// Performs cleanup and safety validation

// ---------- Imports ----------

const fs = require('node:fs');
const path = require('node:path');

const {
    execFileSync
} = require('node:child_process');

const {
    GENERATED_FILES,
    GENERATED_DIRECTORIES,
    PROTECTED_FILES,
    PROTECTED_DIRECTORIES,
    PROTECTED_NESTED_DIRECTORIES
} = require('./cleanup-allowlist');

// ---------- Repository Root ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);


// ---------- Git Environment ----------

function getGitEnvironment() {
    const env = { ...process.env };

    // Prevent inherited Git settings from
    // redirecting repository discovery.

    const repositoryVariables = [
        'GIT_DIR',
        'GIT_WORK_TREE',
        'GIT_COMMON_DIR',
        'GIT_INDEX_FILE',
        'GIT_PREFIX',
        'GIT_OBJECT_DIRECTORY',
        'GIT_ALTERNATE_OBJECT_DIRECTORIES',
        'GIT_CEILING_DIRECTORIES'
    ];

    for (const variable of repositoryVariables) {
        delete env[variable];
    }

    return env;
}

// ---------- Canonical Filesystem Path ----------

function getCanonicalPath(filePath) {
    return path.normalize(
        fs.realpathSync.native(
            path.resolve(filePath)
        )
    );
}

// ---------- Verify Repository Root ----------

function verifyRepositoryRoot(rootDir) {
    const requestedRoot = getCanonicalPath(
        rootDir
    );

    let gitRoot;

    try {
        gitRoot = execFileSync(
            'git',
            [
                'rev-parse',
                '--show-toplevel'
            ],
            {
                cwd: requestedRoot,
                encoding: 'utf8',
                env: getGitEnvironment(),
                windowsHide: true
            }
        ).trim();
    } catch (error) {
        throw new Error(
            'Cleanup must target a valid Git repository root.',
            {
                cause: error
            }
        );
    }

    const actualRoot = getCanonicalPath(
        gitRoot
    );

    // Use platform-aware path comparison.

    const relativePath = path.relative(
        actualRoot,
        requestedRoot
    );

    if (relativePath !== '') {
        throw new Error(
            'Cleanup must target the repository root.\n' +
            `Requested root: ${requestedRoot}\n` +
            `Actual Git root: ${actualRoot}\n` +
            `Relative path: ${relativePath}`
        );
    }
}

// ---------- Normalize Path ----------

function normalizePath(relativePath) {
    return relativePath
        .replace(/\\/g, '/')
        .toLowerCase();
}

// ---------- Validate Target Path ----------

function resolveSafePath(rootDir, relativePath) {
    if (
        typeof relativePath !== 'string' ||
        relativePath.trim() === '' ||
        path.isAbsolute(relativePath) ||
        path.win32.isAbsolute(relativePath) ||
        relativePath.split(/[\\/]/).includes('..')
    ) {
        throw new Error(
            `Unsafe cleanup path: ${relativePath}`
        );
    }

    const absolutePath = path.resolve(
        rootDir,
        relativePath
    );

    const relative = path.relative(
        rootDir,
        absolutePath
    );

    if (
        relative === '' ||
        relative === '..' ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
    ) {
        throw new Error(
            `Target is outside the allowed cleanup area: ${relativePath}`
        );
    }

    return absolutePath;
}

// ---------- Check Protected Paths ----------

function isProtectedPath(relativePath) {
    const normalized = normalizePath(
        relativePath
    );

    const protectedFile = PROTECTED_FILES.some(
        file => normalized === normalizePath(file)
    );

    const protectedDirectory =
        PROTECTED_DIRECTORIES.some(directory => {
            const protectedPath =
                normalizePath(directory);

            return (
                normalized === protectedPath ||
                normalized.startsWith(
                    `${protectedPath}/`
                )
            );
        });

    return protectedFile || protectedDirectory;
}

// ---------- Check Git-Tracked Files ----------

function isGitTracked(rootDir, relativePath) {
    const result = execFileSync(
        'git',
        [
            '--literal-pathspecs',
            'ls-files',
            '--cached',
            '-z',
            '--',
            relativePath
        ],
        {
            cwd: rootDir,
            encoding: 'utf8',
            env: getGitEnvironment(),
            windowsHide: true
        }
    );

    return result.length > 0;
}

// ---------- Check Symbolic Links ----------

function hasSymbolicLink(rootDir, absolutePath) {
    const relativePath = path.relative(
        rootDir,
        absolutePath
    );

    const parts = relativePath.split(path.sep);

    let currentPath = rootDir;

    for (const part of parts) {
        currentPath = path.join(
            currentPath,
            part
        );

        try {
            const stats = fs.lstatSync(
                currentPath
            );

            if (stats.isSymbolicLink()) {
                return true;
            }
        } catch (error) {
            if (error.code === 'ENOENT') {
                return false;
            }

            throw error;
        }
    }

    return false;
}

// ---------- Inspect Generated Directory ----------

function inspectGeneratedDirectory(directoryPath) {
    const entries = fs.readdirSync(
        directoryPath,
        {
            withFileTypes: true
        }
    );

    for (const entry of entries) {
        const entryPath = path.join(
            directoryPath,
            entry.name
        );

        if (entry.isSymbolicLink()) {
            return {
                safe: false,
                reason: `Symbolic link found: ${entryPath}`
            };
        }

        if (entry.isDirectory()) {
            const protectedDirectory =
                PROTECTED_NESTED_DIRECTORIES.includes(
                    entry.name.toLowerCase()
                );

            if (protectedDirectory) {
                return {
                    safe: false,
                    reason: `Historical directory found: ${entryPath}`
                };
            }

            const nestedResult =
                inspectGeneratedDirectory(entryPath);

            if (!nestedResult.safe) {
                return nestedResult;
            }
        } else if (!entry.isFile()) {
            return {
                safe: false,
                reason: `Unsupported artifact type: ${entryPath}`
            };
        } else if (
            PROTECTED_FILES.some(
                file =>
                    path.basename(file).toLowerCase() ===
                    entry.name.toLowerCase()
            )
        ) {
            return {
                safe: false,
                reason: `Protected file found: ${entryPath}`
            };
        }
    }

    return {
        safe: true,
        reason: null
    };
}

// ---------- Clean Generated Artifact ----------

function cleanArtifact({
    rootDir,
    relativePath,
    type,
    dryRun
}) {
    const absolutePath = resolveSafePath(
        rootDir,
        relativePath
    );

    // Protect configuration and documentation.

    if (isProtectedPath(relativePath)) {
        return {
            path: relativePath,
            status: 'PROTECTED',
            reason: 'Path is explicitly protected.'
        };
    }

    // Prevent deletion through symbolic links.

    if (hasSymbolicLink(rootDir, absolutePath)) {
        return {
            path: relativePath,
            status: 'PROTECTED',
            reason: 'Symbolic links are not allowed.'
        };
    }

    // Protect Git-tracked files and directories
    // containing Git-tracked files.

    if (isGitTracked(rootDir, relativePath)) {
        return {
            path: relativePath,
            status: 'PROTECTED',
            reason: 'Contains source-controlled artifacts.'
        };
    }

    // Missing artifacts are not considered errors.

    let stats;

    try {
        stats = fs.lstatSync(absolutePath);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return {
                path: relativePath,
                status: 'MISSING',
                reason: 'Artifact does not exist.'
            };
        }

        throw error;
    }

    // Validate expected artifact type.

    if (
        (type === 'file' && !stats.isFile()) ||
        (type === 'directory' && !stats.isDirectory())
    ) {
        return {
            path: relativePath,
            status: 'PROTECTED',
            reason: 'Artifact type does not match allowlist.'
        };
    }

    // Inspect nested directory contents.

    if (type === 'directory') {
        const inspection =
            inspectGeneratedDirectory(absolutePath);

        if (!inspection.safe) {
            return {
                path: relativePath,
                status: 'PROTECTED',
                reason: inspection.reason
            };
        }
    }

    // Preview without deleting.

    if (dryRun) {
        return {
            path: relativePath,
            status: 'WOULD_DELETE',
            reason: 'Dry-run mode.'
        };
    }

    // Delete approved artifact.

    fs.rmSync(absolutePath, {
        recursive: type === 'directory',
        force: true
    });

    return {
        path: relativePath,
        status: 'DELETED',
        reason: null
    };
}

// ---------- Execute Cleanup ----------

function cleanupGeneratedReports({
    rootDir = ROOT_DIR,
    dryRun = true
} = {}) {
    verifyRepositoryRoot(rootDir);

    const targets = [
        ...GENERATED_FILES.map(file => ({
            path: file,
            type: 'file'
        })),
        ...GENERATED_DIRECTORIES.map(directory => ({
            path: directory,
            type: 'directory'
        }))
    ];

    const results = [];

    for (const target of targets) {
        try {
            const result = cleanArtifact({
                rootDir,
                relativePath: target.path,
                type: target.type,
                dryRun
            });

            results.push(result);
        } catch (error) {
            results.push({
                path: target.path,
                status: 'ERROR',
                reason: error.message
            });
        }
    }

    const summary = {
        total: results.length,
        deleted: results.filter(
            result => result.status === 'DELETED'
        ).length,
        wouldDelete: results.filter(
            result => result.status === 'WOULD_DELETE'
        ).length,
        missing: results.filter(
            result => result.status === 'MISSING'
        ).length,
        protected: results.filter(
            result => result.status === 'PROTECTED'
        ).length,
        errors: results.filter(
            result => result.status === 'ERROR'
        ).length
    };

    return {
        success: summary.errors === 0,
        dryRun,
        rootDir,
        generatedAt: new Date().toISOString(),
        summary,
        results
    };
}

// ---------- Print Cleanup Results ----------

function printCleanupResults(report) {
    console.log(
        '\n=========================================='
    );

    console.log(
        ' LOCAL GENERATED REPORT CLEANUP'
    );

    console.log(
        '=========================================='
    );

    console.log(`Repository: ${report.rootDir}`);

    console.log(
        `Mode: ${report.dryRun ? 'DRY RUN' : 'DELETE'}`
    );

    console.log('');

    const icons = {
        DELETED: '[DELETED]',
        WOULD_DELETE: '[PREVIEW]',
        MISSING: '[MISSING]',
        PROTECTED: '[PROTECTED]',
        ERROR: '[ERROR]'
    };

    for (const result of report.results) {
        console.log(
            `${icons[result.status]} ${result.path}`
        );

        if (
            result.reason &&
            ['PROTECTED', 'ERROR'].includes(
                result.status
            )
        ) {
            console.log(
                `    Reason: ${result.reason}`
            );
        }
    }

    console.log(
        '\n=========================================='
    );

    console.log(' CLEANUP SUMMARY');

    console.log(
        '=========================================='
    );

    console.log(
        `Total artifacts : ${report.summary.total}`
    );

    console.log(
        `Deleted         : ${report.summary.deleted}`
    );

    console.log(
        `Would delete    : ${report.summary.wouldDelete}`
    );

    console.log(
        `Missing         : ${report.summary.missing}`
    );

    console.log(
        `Protected       : ${report.summary.protected}`
    );

    console.log(
        `Errors          : ${report.summary.errors}`
    );

    if (!report.success) {
        console.error(
            '\nCleanup completed with errors.'
        );
    } else if (report.summary.protected > 0) {
        console.warn(
            '\nProtected artifacts were preserved. Review them before running validation.'
        );
    } else {
        console.log(
            '\nCleanup completed successfully.'
        );
    }
}

// ---------- CLI Execution ----------

if (require.main === module) {
    try {
        const args = process.argv.slice(2);

        const supportedArgs = [
            '--dry-run',
            '--execute'
        ];

        const invalidArgs = args.filter(
            arg => !supportedArgs.includes(arg)
        );

        if (
            invalidArgs.length > 0 ||
            (
                args.includes('--dry-run') &&
                args.includes('--execute')
            )
        ) {
            throw new Error(
                'Use either --dry-run or --execute.'
            );
        }

        const dryRun = !args.includes('--execute');

        const report = cleanupGeneratedReports({
            dryRun
        });

        printCleanupResults(report);

        if (!report.success) {
            process.exitCode = 1;
        } else if (report.summary.protected > 0) {
            process.exitCode = 2;
        }
    } catch (error) {
        console.error(
            `Cleanup failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {
    cleanupGeneratedReports,
    resolveSafePath,
    isProtectedPath,
    isGitTracked,
    inspectGeneratedDirectory,
    printCleanupResults
};