// QA Reporting Publication Security

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// ---------- Security Configuration ----------

function validateSecurityConfig(config) {

    if (
        !config ||
        config.schemaVersion !== '1.0.0' ||
        config.enabled !== true
    ) {
        throw new Error(
            'Publication security must be enabled.'
        );
    }

    if (
        typeof config.trustedRepository !== 'string' ||
        !config.trustedRepository ||
        typeof config.trustedWorkflow !== 'string' ||
        !config.trustedWorkflow ||
        config.trustedBranch !== 'main'
    ) {
        throw new Error(
            'Invalid trusted publication configuration.'
        );
    }

    // ---------- Trusted Release Source Policy ----------

    if (
        config.releaseSource
            ?.requireTrustedBranchAncestry !== true ||
        config.releaseSource
            ?.allowUnmergedCommits !== false
    ) {
        throw new Error(
            'Unsafe release source security configuration.'
        );
    }

    // ---------- Execution Eligibility Policy ----------

    if (
        !Array.isArray(config.allowedEvents) ||
        !Array.isArray(config.allowedExecutionTypes)
    ) {
        throw new Error(
            'Invalid publication eligibility configuration.'
        );
    }

    // ---------- Publication Security Policy ----------

    if (
        config.attachments?.allow !== false ||
        config.archiveProtection
            ?.protectExistingArchives !== true ||
        config.pages?.visibilityPolicy !== 'PUBLIC_SAFE_ONLY'
    ) {
        throw new Error(
            'Unsafe publication security configuration.'
        );
    }

    // ---------- Release Tag Pattern ----------

    if (
        typeof config.releaseTagPattern !== 'string' ||
        !config.releaseTagPattern
    ) {
        throw new Error(
            'Invalid release tag security configuration.'
        );
    }

    new RegExp(config.releaseTagPattern);

    return config;
}

function loadSecurityConfig(rootDir) {

    const configPath = path.join(
        rootDir,
        '.github',
        'config',
        'publication-security.json'
    );

    return validateSecurityConfig(
        JSON.parse(
            fs.readFileSync(configPath, 'utf8')
        )
    );
}

// ---------- Trusted Execution Validation ----------

function validateTrustedExecution({
    context,
    source,
    config
}) {

    validateSecurityConfig(config);

    if (!context || !source) {
        throw new Error(
            'Publication execution identity is unavailable.'
        );
    }

    if (
        source.repository !== config.trustedRepository ||
        context.repository !== config.trustedRepository
    ) {
        throw new Error(
            'Untrusted publication repository.'
        );
    }

    if (
        source.workflowRef !==
        `${config.trustedRepository}/${config.trustedWorkflow}@${source.ref}`
    ) {
        throw new Error(
            'Untrusted publication workflow.'
        );
    }

    if (
        !['schedule', 'push'].includes(source.eventName) ||
        !config.allowedEvents.includes(source.eventName)
    ) {
        throw new Error(
            'Unauthorized publication event.'
        );
    }

    if (
        !config.allowedExecutionTypes.includes(
            context.executionType
        )
    ) {
        throw new Error(
            'Unauthorized publication execution type.'
        );
    }

    if (
        context.officialReportingEligible !== true ||
        context.publicationEligible !== true ||
        context.historicalRetentionEligible !== true ||
        context.publicationPolicy?.status !== 'ELIGIBLE'
    ) {
        throw new Error(
            'Execution is not eligible for publication.'
        );
    }

    if (
        !/^[a-f0-9]{40}$/i.test(
            String(source.commitSha || '')
        ) ||
        context.commitSha !== source.commitSha ||
        source.workflowSha !== source.commitSha
    ) {
        throw new Error(
            'Publication source commit mismatch.'
        );
    }

    if (
        !/^[1-9]\d*$/.test(String(source.runId)) ||
        !/^[1-9]\d*$/.test(String(source.runAttempt)) ||
        String(context.runId) !== String(source.runId) ||
        String(context.runAttempt) !== String(source.runAttempt)
    ) {
        throw new Error(
            'Publication execution identity mismatch.'
        );
    }

    if (context.executionType === 'SCHEDULED') {

        if (
            source.eventName !== 'schedule' ||
            source.ref !== `refs/heads/${config.trustedBranch}` ||
            context.releaseTag != null
        ) {
            throw new Error(
                'Unauthorized scheduled publication.'
            );
        }

    } else if (context.executionType === 'RELEASE_TAG') {

        const releaseTag = context.releaseTag;

        if (
            source.eventName !== 'push' ||
            typeof releaseTag !== 'string' ||
            !/^v\d+\.\d+\.\d+$/.test(releaseTag) ||
            !new RegExp(config.releaseTagPattern).test(releaseTag) ||
            source.ref !== `refs/tags/${releaseTag}`
        ) {
            throw new Error(
                'Unauthorized release-tag publication.'
            );
        }

    } else {

        throw new Error(
            'Unsupported publication execution type.'
        );
    }

    return {
        trusted: true,
        repository: source.repository,
        runId: String(source.runId),
        runAttempt: String(source.runAttempt),
        commitSha: source.commitSha
    };
}

// ---------- Sensitive Content Patterns ----------

const SECRET_PATTERNS = [

    {
        id: 'PRIVATE_KEY',
        pattern: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/
    },

    {
        id: 'GITHUB_TOKEN',
        pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/
    },

    {
        id: 'AWS_ACCESS_KEY',
        pattern: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/
    },

    {
        id: 'BEARER_TOKEN',
        pattern: /\bBearer\s+[A-Za-z0-9._~+/-]{16,}={0,2}/i
    },

    {
        id: 'JWT_TOKEN',
        pattern: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/
    },

    {
        id: 'SLACK_TOKEN',
        pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/
    },

    {
        id: 'CREDENTIAL_URL',
        pattern: /[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@/i
    },

    {
        id: 'SENSITIVE_ASSIGNMENT',
        pattern: /["']?(?:password|passwd|client_secret|access_token|refresh_token|api_key|apikey|authorization)["']?\s*[:=]\s*["'][^"'\r\n]{8,}["']/i
    }
];

function detectSensitiveContent(content) {

    return SECRET_PATTERNS
        .filter(rule => rule.pattern.test(content))
        .map(rule => rule.id);
}

// ---------- Publication File Restrictions ----------

const FORBIDDEN_DIRECTORIES = new Set([
    '.git',
    '.github',
    'node_modules',
    'allure-results',
    'test-results',
    'playwright-report',
    'attachments',
    'traces',
    'screenshots',
    'videos'
]);

const FORBIDDEN_FILE_NAMES = new Set([
    '.npmrc',
    '.netrc',
    '.gitconfig',
    'storage-state.json',
    'storagestate.json',
    'auth.json',
    'credentials.json',
    'secrets.json',
    'id_rsa',
    'id_ed25519'
]);

const FORBIDDEN_EXTENSIONS = new Set([
    '.pem',
    '.key',
    '.p12',
    '.pfx',
    '.jks',
    '.har',
    '.zip',
    '.gz',
    '.webm',
    '.mp4',
    '.log',
    '.tap',
    '.map'
]);

const TEXT_EXTENSIONS = new Set([
    '.html',
    '.htm',
    '.json',
    '.js',
    '.mjs',
    '.css',
    '.svg',
    '.txt',
    '.xml',
    '.csv',
    '.md',
    '.webmanifest'
]);

const IMAGE_EXTENSIONS = new Set([
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.webp',
    '.ico'
]);

const FONT_EXTENSIONS = new Set([
    '.woff',
    '.woff2',
    '.ttf',
    '.eot'
]);

// ---------- Publication File Inspection ----------

function inspectPublicationFiles({
    stage,
    approvedAssetHashes = {}
}) {

    const findings = [];

    let scannedFiles = 0;

    if (
        !fs.existsSync(stage) ||
        !fs.lstatSync(stage).isDirectory() ||
        fs.lstatSync(stage).isSymbolicLink()
    ) {
        throw new Error(
            'Publication staging directory is invalid.'
        );
    }

    function addFinding(file, rule) {

        findings.push({
            file,
            rule
        });
    }

    function walk(directory) {

        for (
            const entry of fs.readdirSync(
                directory,
                { withFileTypes: true }
            )
        ) {

            const fullPath = path.join(
                directory,
                entry.name
            );

            const relativePath = path
                .relative(stage, fullPath)
                .split(path.sep)
                .join('/');

            const name = entry.name.toLowerCase();

            if (entry.isSymbolicLink()) {

                addFinding(
                    relativePath,
                    'SYMBOLIC_LINK'
                );

                continue;
            }

            if (entry.isDirectory()) {

                if (
                    FORBIDDEN_DIRECTORIES.has(name) ||
                    name.startsWith('.')
                ) {

                    addFinding(
                        relativePath,
                        'FORBIDDEN_DIRECTORY'
                    );

                    continue;
                }

                walk(fullPath);

                continue;
            }

            if (!entry.isFile()) {

                addFinding(
                    relativePath,
                    'UNSUPPORTED_FILE_TYPE'
                );

                continue;
            }

            scannedFiles++;

            const extension = path
                .extname(name)
                .toLowerCase();

            if (
                name === '.env' ||
                name.startsWith('.env.') ||
                FORBIDDEN_FILE_NAMES.has(name) ||
                FORBIDDEN_EXTENSIONS.has(extension) ||
                (
                    name.startsWith('.') &&
                    name !== '.nojekyll'
                )
            ) {

                addFinding(
                    relativePath,
                    'FORBIDDEN_FILE'
                );

                continue;
            }

            if (name === '.nojekyll') {

                if (fs.statSync(fullPath).size !== 0) {
                    addFinding(
                        relativePath,
                        'INVALID_NOJEKYLL'
                    );
                }

                continue;
            }

            if (
                IMAGE_EXTENSIONS.has(extension) ||
                FONT_EXTENSIONS.has(extension)
            ) {

                const digest = hashFile(fullPath);

                if (
                    !Object.hasOwn(
                        approvedAssetHashes,
                        relativePath
                    ) ||
                    approvedAssetHashes[relativePath] !== digest
                ) {

                    addFinding(
                        relativePath,
                        'UNAPPROVED_BINARY_ASSET'
                    );
                }

                continue;
            }

            if (!TEXT_EXTENSIONS.has(extension)) {

                addFinding(
                    relativePath,
                    'UNAPPROVED_FILE_TYPE'
                );

                continue;
            }

            const content = fs.readFileSync(
                fullPath,
                'utf8'
            );

            for (
                const rule of detectSensitiveContent(content)
            ) {

                addFinding(
                    relativePath,
                    rule
                );
            }
        }
    }

    walk(stage);

    return {
        valid: findings.length === 0,
        scannedFiles,
        findingCount: findings.length,
        findings
    };
}

// ---------- File Integrity ----------

function hashFile(filePath) {

    return crypto
        .createHash('sha256')
        .update(fs.readFileSync(filePath))
        .digest('hex');
}

function createFileInventory(rootDir) {

    const inventory = Object.create(null);

    if (!fs.existsSync(rootDir)) {
        return inventory;
    }

    if (
        fs.lstatSync(rootDir).isSymbolicLink() ||
        !fs.lstatSync(rootDir).isDirectory()
    ) {
        throw new Error(
            'Invalid archive inventory directory.'
        );
    }

    function walk(directory) {

        for (
            const entry of fs.readdirSync(
                directory,
                { withFileTypes: true }
            )
        ) {

            const fullPath = path.join(
                directory,
                entry.name
            );

            if (entry.isSymbolicLink()) {

                throw new Error(
                    'Archive contains a symbolic link.'
                );
            }

            if (entry.isDirectory()) {

                walk(fullPath);

            } else if (entry.isFile()) {

                const relativePath = path
                    .relative(rootDir, fullPath)
                    .split(path.sep)
                    .join('/');

                inventory[relativePath] =
                    hashFile(fullPath);

            } else {

                throw new Error(
                    'Unsupported archive file type.'
                );
            }
        }
    }

    walk(rootDir);

    return inventory;
}

// ---------- Historical Archive Protection ----------

function validateArchiveIntegrity({
    before,
    after,
    authorizedRemovedArchives = []
}) {

    const allowedRemovals = new Set(
        authorizedRemovedArchives
    );

    for (
        const archiveId of allowedRemovals
    ) {

        if (
            !/^run-[1-9]\d*-attempt-[1-9]\d*$/.test(
                archiveId
            )
        ) {
            throw new Error(
                'Invalid authorized archive removal.'
            );
        }
    }

    for (
        const [file, originalHash] of
        Object.entries(before)
    ) {

        const archiveId = file.split('/')[0];

        if (!Object.hasOwn(after, file)) {

            if (!allowedRemovals.has(archiveId)) {

                throw new Error(
                    'Unauthorized archive removal detected.'
                );
            }

            continue;
        }

        if (after[file] !== originalHash) {

            throw new Error(
                'Unauthorized archive modification detected.'
            );
        }
    }

    const existingArchives = new Set(
        Object.keys(before).map(
            file => file.split('/')[0]
        )
    );

    for (const file of Object.keys(after)) {

        const archiveId = file.split('/')[0];

        if (
            existingArchives.has(archiveId) &&
            !Object.hasOwn(before, file)
        ) {

            throw new Error(
                'Unauthorized archive file addition detected.'
            );
        }
    }

    // Authorized removals must remove the complete archive.

    for (const archiveId of allowedRemovals) {

        if (
            Object.keys(after).some(
                file => file.startsWith(`${archiveId}/`)
            )
        ) {

            throw new Error(
                'Authorized archive removal is incomplete.'
            );
        }
    }

    return {
        valid: true
    };
}

// ---------- Exports ----------

module.exports = {
    validateSecurityConfig,
    loadSecurityConfig,
    validateTrustedExecution,
    detectSensitiveContent,
    inspectPublicationFiles,
    hashFile,
    createFileInventory,
    validateArchiveIntegrity
};