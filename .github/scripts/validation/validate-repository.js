// Centralized JavaScript and Configuration Validation

// ---------- Imports ----------

const fs = require('node:fs');
const path = require('node:path');

const {
    spawnSync
} = require('node:child_process');

const VALIDATION_CONFIG = require(
    './validation-config'
);

// ---------- Repository Root ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

// ---------- Normalize Relative Path ----------

function normalizeRelativePath(filePath) {
    return filePath.replace(/\\/g, '/');
}

// ---------- Check Directory Scope ----------

function isWithinDirectory(filePath, directory) {
    const normalizedFile =
        normalizeRelativePath(filePath);

    const normalizedDirectory =
        normalizeRelativePath(directory)
            .replace(/\/+$/, '');

    return (
        normalizedFile === normalizedDirectory ||
        normalizedFile.startsWith(
            `${normalizedDirectory}/`
        )
    );
}

// ---------- Discover Directory Files ----------

function discoverDirectoryFiles({
    rootDir,
    directory,
    extensions,
    excludedDirectories
}) {
    const files = [];

    const absoluteDirectory = path.resolve(
        rootDir,
        directory
    );

    if (!fs.existsSync(absoluteDirectory)) {
        return files;
    }

    const excluded = new Set(
        excludedDirectories.map(
            item => item.toLowerCase()
        )
    );

    // Do not follow symbolic links in source paths.

    let currentPath = rootDir;

    for (const part of directory.split(/[\\/]/)) {
        if (excluded.has(part.toLowerCase())) {
            return files;
        }

        currentPath = path.join(currentPath, part);

        if (fs.lstatSync(currentPath).isSymbolicLink()) {
            return files;
        }
    }

    function walk(currentDirectory) {
        const entries = fs.readdirSync(
            currentDirectory,
            {
                withFileTypes: true
            }
        );

        for (const entry of entries) {
            const entryPath = path.join(
                currentDirectory,
                entry.name
            );

            // Do not follow symbolic links.

            if (entry.isSymbolicLink()) {
                continue;
            }

            // Exclude dependency and generated directories.

            if (entry.isDirectory()) {
                if (
                    excluded.has(
                        entry.name.toLowerCase()
                    )
                ) {
                    continue;
                }

                walk(entryPath);

                continue;
            }

            if (!entry.isFile()) {
                continue;
            }

            const extension = path.extname(
                entry.name
            ).toLowerCase();

            if (!extensions.includes(extension)) {
                continue;
            }

            files.push(
                normalizeRelativePath(
                    path.relative(
                        rootDir,
                        entryPath
                    )
                )
            );
        }
    }

    walk(absoluteDirectory);

    return files.sort();
}

// ---------- Discover JavaScript Files ----------

function discoverJavaScriptFiles(
    rootDir,
    config = VALIDATION_CONFIG
) {
    const files = new Set();

    // Discover JavaScript files at repository root.

    const rootEntries = fs.readdirSync(
        rootDir,
        {
            withFileTypes: true
        }
    );

    for (const entry of rootEntries) {
        if (!entry.isFile()) {
            continue;
        }

        const extension = path.extname(
            entry.name
        ).toLowerCase();

        if (
            config.JAVASCRIPT_EXTENSIONS.includes(
                extension
            )
        ) {
            files.add(entry.name);
        }
    }

    // Discover JavaScript files from source directories.

    for (const directory of config.SOURCE_DIRECTORIES) {
        const discoveredFiles = discoverDirectoryFiles({
            rootDir,
            directory,
            extensions: config.JAVASCRIPT_EXTENSIONS,
            excludedDirectories:
                config.EXCLUDED_DIRECTORIES
        });

        for (const file of discoveredFiles) {
            files.add(file);
        }
    }

    return [...files].sort();
}

// ---------- Discover JSON Configuration Files ----------

function discoverJsonFiles(
    rootDir,
    config = VALIDATION_CONFIG
) {
    const files = new Set(
        config.REQUIRED_JSON_FILES.map(
            normalizeRelativePath
        )
    );

    for (const directory of config.JSON_CONFIG_DIRECTORIES) {
        const discoveredFiles = discoverDirectoryFiles({
            rootDir,
            directory,
            extensions: ['.json'],
            excludedDirectories:
                config.EXCLUDED_DIRECTORIES
        });

        for (const file of discoveredFiles) {
            files.add(file);
        }
    }

    return [...files].sort();
}

// ---------- Read Nearest Package Module Type ----------

function findPackageModuleType(
    rootDir,
    relativePath
) {
    let directory = path.dirname(
        path.resolve(rootDir, relativePath)
    );

    const repositoryRoot = path.resolve(rootDir);

    while (true) {
        const packagePath = path.join(
            directory,
            'package.json'
        );

        if (fs.existsSync(packagePath)) {
            const packageData = JSON.parse(
                fs.readFileSync(
                    packagePath,
                    'utf8'
                )
            );

            if (
                packageData === null ||
                typeof packageData !== 'object' ||
                Array.isArray(packageData)
            ) {
                throw new Error(
                    `Invalid package configuration: ${packagePath}`
                );
            }

            if (
                packageData.type !== undefined &&
                !['module', 'commonjs'].includes(
                    packageData.type
                )
            ) {
                throw new Error(
                    `Invalid package module type: ${packagePath}`
                );
            }

            // A nearer package.json establishes
            // its own package scope.

            return packageData.type || null;
        }

        if (
            path.relative(
                repositoryRoot,
                directory
            ) === ''
        ) {
            break;
        }

        const parentDirectory = path.dirname(
            directory
        );

        if (parentDirectory === directory) {
            break;
        }

        directory = parentDirectory;
    }

    return null;
}


// ---------- Determine JavaScript Module Type ----------

function detectModuleType(
    rootDir,
    relativePath,
    config = VALIDATION_CONFIG
) {
    const normalizedPath =
        normalizeRelativePath(relativePath);

    const extension = path.extname(
        normalizedPath
    ).toLowerCase();

    // ---------- Explicit File Extensions ----------

    // Explicit extensions have the highest priority.

    if (extension === '.mjs') {
        return 'module';
    }

    if (extension === '.cjs') {
        return 'commonjs';
    }

    // ---------- Explicit ES Module Files ----------

    const isExplicitEsModule =
        (config.ES_MODULE_FILES || []).some(
            file =>
                normalizeRelativePath(file) ===
                normalizedPath
        );

    if (isExplicitEsModule) {
        return 'module';
    }

    // ---------- ES Module Directory Overrides ----------

    const isEsModuleDirectory =
        (config.ES_MODULE_DIRECTORIES || []).some(
            directory =>
                isWithinDirectory(
                    normalizedPath,
                    directory
                )
        );

    if (isEsModuleDirectory) {
        return 'module';
    }

    // ---------- Package Module Configuration ----------

    const packageModuleType =
        findPackageModuleType(
            rootDir,
            normalizedPath
        );

    if (packageModuleType) {
        return packageModuleType;
    }

    // ---------- Default Repository Module Type ----------

    return config.DEFAULT_MODULE_TYPE || 'commonjs';
}

// ---------- Validate JavaScript Syntax ----------

function validateJavaScriptFile(
    rootDir,
    relativePath,
    config = VALIDATION_CONFIG
) {
    let moduleType = null;

    try {
        const absolutePath = path.resolve(
            rootDir,
            relativePath
        );

        moduleType = detectModuleType(
            rootDir,
            relativePath,
            config
        );

        const source = fs.readFileSync(
            absolutePath,
            'utf8'
        );

        // Validate through standard input so that
        // the module context can be explicitly set.
        //
        // This checks syntax without executing the file.

        const result = spawnSync(
            process.execPath,
            [
                `--input-type=${moduleType}`,
                '--check'
            ],
            {
                input: source,
                encoding: 'utf8',
                cwd: rootDir,
                windowsHide: true,
                timeout: 15000,
                maxBuffer: 1024 * 1024
            }
        );

        if (result.error) {
            throw result.error;
        }

        if (result.status !== 0) {
            const errorMessage = (
                result.stderr ||
                result.stdout ||
                `Syntax checker terminated: ${
                    result.signal || result.status
                }`
            ).trim();

            return {
                file: relativePath,
                type: 'JAVASCRIPT',
                moduleType,
                status: 'FAILED',
                error: errorMessage.replace(
                    /\[stdin\]/g,
                    relativePath
                )
            };
        }

        return {
            file: relativePath,
            type: 'JAVASCRIPT',
            moduleType,
            status: 'PASSED',
            error: null
        };

    } catch (error) {
        return {
            file: relativePath,
            type: 'JAVASCRIPT',
            moduleType,
            status: 'FAILED',
            error: error.message
        };
    }
}

// ---------- Validate JSON Configuration ----------

function validateJsonFile(
    rootDir,
    relativePath,
    config = VALIDATION_CONFIG
) {
    const absolutePath = path.resolve(
        rootDir,
        relativePath
    );

    const required =
        config.REQUIRED_JSON_FILES
            .map(normalizeRelativePath)
            .includes(
                normalizeRelativePath(relativePath)
            );

    try {
        if (!fs.existsSync(absolutePath)) {
            return {
                file: relativePath,
                type: 'JSON',
                required,
                status: 'FAILED',
                error: 'Configuration file does not exist.'
            };
        }

        const content = fs.readFileSync(
            absolutePath,
            'utf8'
        );

        const data = JSON.parse(content);

        // Configuration files must contain JSON objects.

        if (
            data === null ||
            typeof data !== 'object' ||
            Array.isArray(data)
        ) {
            throw new Error(
                'Configuration must contain a JSON object.'
            );
        }

        // Validate the package module type when specified.

        if (
            path.basename(relativePath) === 'package.json' &&
            data.type !== undefined &&
            !['commonjs', 'module'].includes(data.type)
        ) {
            throw new Error(
                'Invalid package.json module type.'
            );
        }

        return {
            file: relativePath,
            type: 'JSON',
            required,
            status: 'PASSED',
            error: null
        };

    } catch (error) {
        return {
            file: relativePath,
            type: 'JSON',
            required,
            status: 'FAILED',
            error: error.message
        };
    }
}

// ---------- Generate Validation Summary ----------

function createValidationSummary(results) {
    const javascriptResults = results.filter(
        result => result.type === 'JAVASCRIPT'
    );

    const jsonResults = results.filter(
        result => result.type === 'JSON'
    );

    const passed = results.filter(
        result => result.status === 'PASSED'
    ).length;

    const failed = results.filter(
        result => result.status === 'FAILED'
    ).length;

    return {
        total: results.length,
        passed,
        failed,

        javascript: {
            total: javascriptResults.length,

            commonjs: javascriptResults.filter(
                result =>
                    result.moduleType === 'commonjs'
            ).length,

            modules: javascriptResults.filter(
                result =>
                    result.moduleType === 'module'
            ).length,

            unknownModuleType: javascriptResults.filter(
                result =>
                    result.moduleType === null
            ).length,

            passed: javascriptResults.filter(
                result => result.status === 'PASSED'
            ).length,

            failed: javascriptResults.filter(
                result => result.status === 'FAILED'
            ).length
        },

        json: {
            total: jsonResults.length,

            passed: jsonResults.filter(
                result => result.status === 'PASSED'
            ).length,

            failed: jsonResults.filter(
                result => result.status === 'FAILED'
            ).length
        }
    };
}

// ---------- Execute Repository Validation ----------

function validateRepository({
    rootDir = ROOT_DIR,
    config = VALIDATION_CONFIG
} = {}) {
    const startedAt = Date.now();

    const resolvedRoot = path.resolve(rootDir);

    const javascriptFiles =
        discoverJavaScriptFiles(
            resolvedRoot,
            config
        );

    const jsonFiles =
        discoverJsonFiles(
            resolvedRoot,
            config
        );

    if (javascriptFiles.length === 0) {
        throw new Error(
            'No JavaScript source files were discovered.'
        );
    }

    const results = [];

    // Validate JSON configuration first.

    for (const file of jsonFiles) {
        results.push(
            validateJsonFile(
                resolvedRoot,
                file,
                config
            )
        );
    }

    // Validate all discovered JavaScript files.

    for (const file of javascriptFiles) {
        results.push(
            validateJavaScriptFile(
                resolvedRoot,
                file,
                config
            )
        );
    }

    const summary = createValidationSummary(
        results
    );

    return {
        success: summary.failed === 0,
        status:
            summary.failed === 0
                ? 'PASSED'
                : 'FAILED',

        repositoryRoot: resolvedRoot,
        generatedAt: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        summary,
        results
    };
}

// ---------- Print Validation Results ----------

function printValidationResults(report) {
    console.log(
        '\n=========================================='
    );

    console.log(
        ' REPOSITORY SYNTAX AND CONFIG VALIDATION'
    );

    console.log(
        '=========================================='
    );

    console.log(
        `Repository: ${report.repositoryRoot}`
    );

    console.log('');

    for (const result of report.results) {
        const moduleLabel =
            result.type === 'JAVASCRIPT'
                ? ` | ${result.moduleType || 'unknown'}`
                : '';

        console.log(
            `[${result.status}] ` +
            `[${result.type}${moduleLabel}] ` +
            result.file
        );

        if (result.error) {
            console.error(result.error);
            console.error('');
        }
    }

    console.log(
        '\n=========================================='
    );

    console.log(' VALIDATION SUMMARY');

    console.log(
        '=========================================='
    );

    console.log(
        `JavaScript files : ${
            report.summary.javascript.total
        }`
    );

    console.log(
        `CommonJS         : ${
            report.summary.javascript.commonjs
        }`
    );

    console.log(
        `ES modules       : ${
            report.summary.javascript.modules
        }`
    );

    console.log(
        `Unknown type     : ${
            report.summary.javascript.unknownModuleType
        }`
    );

    console.log(
        `JSON files       : ${
            report.summary.json.total
        }`
    );

    console.log(
        `Total validated  : ${report.summary.total}`
    );

    console.log(
        `Passed           : ${report.summary.passed}`
    );

    console.log(
        `Failed           : ${report.summary.failed}`
    );

    console.log(
        `Duration         : ${
            (report.durationMs / 1000).toFixed(2)
        }s`
    );

    console.log(
        `Final status     : ${report.status}`
    );

    if (!report.success) {
        console.error(
            '\nRepository validation failed.'
        );
    } else {
        console.log(
            '\nRepository validation passed.'
        );
    }
}

// ---------- CLI Execution ----------

if (require.main === module) {
    try {
        const report = validateRepository();

        printValidationResults(report);

        process.exitCode = report.success ? 0 : 1;

    } catch (error) {
        console.error(
            `Repository validation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {
    discoverDirectoryFiles,
    discoverJavaScriptFiles,
    discoverJsonFiles,
    findPackageModuleType,
    detectModuleType,
    validateJavaScriptFile,
    validateJsonFile,
    createValidationSummary,
    validateRepository,
    printValidationResults
};