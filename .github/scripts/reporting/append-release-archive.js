// Persist Versioned Release QA Archive

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const {

    buildReleaseArchive,
    getArchiveFilename,
    resolveArchiveUpdate

} = require('../core/release-archive');

const {

    loadSecurityConfig,
    validateTrustedExecution,
    createFileInventory

} = require('./publication-security');

const read = file =>

    JSON.parse(
        fs.readFileSync(file, 'utf8')
    );

// ---------- Release Archive Storage Protection ----------

function assertSafeDirectory(directory) {

    const stats = fs.lstatSync(directory);

    if (
        stats.isSymbolicLink() ||
        !stats.isDirectory()
    ) {

        throw new Error(
            'Invalid release archive directory.'
        );
    }
}

// ---------- Existing Archive Protection ----------

function assertExistingArchivesPreserved(
    before,
    after
) {

    for (
        const [file, digest] of
        Object.entries(before)
    ) {

        if (
            !Object.hasOwn(after, file) ||
            after[file] !== digest
        ) {

            throw new Error(
                'Unauthorized release archive modification or removal.'
            );
        }
    }
}

function main() {

    // ---------- Release Execution Eligibility ----------

    if (
        process.env.GITHUB_EVENT_NAME !== 'push' ||
        !process.env.GITHUB_REF?.startsWith('refs/tags/')
    ) {

        console.log(
            'Release archive skipped: not a release-tag execution.'
        );

        return;
    }

    const rootDir = path.resolve(
        __dirname,
        '../../..'
    );

    // ---------- Load Security Configuration ----------

    const securityConfig =
        loadSecurityConfig(rootDir);

    if (
        securityConfig.archiveProtection
            ?.protectExistingArchives !== true
    ) {

        throw new Error(
            'Release archive protection must be enabled.'
        );
    }

    // ---------- Load Release Archive Policy ----------

    const policy = read(

        path.join(
            rootDir,
            '.github/config/release-archives.json'
        )
    );

    if (policy.enabled === false) {

        console.log(
            'Release archives are disabled.'
        );

        return;
    }

    // ---------- Load Execution Evidence ----------

    const context = read(

        path.join(
            rootDir,
            'official-reporting-results/execution-context.json'
        )
    );

    const manifest = read(

        path.join(
            rootDir,
            'official-reporting-results/multi-suite-manifest.json'
        )
    );

    // ---------- Verify Trusted Execution ----------

    validateTrustedExecution({

        config: securityConfig,

        context,

        source: {

            repository:
                process.env.GITHUB_REPOSITORY,

            eventName:
                process.env.GITHUB_EVENT_NAME,

            ref:
                process.env.GITHUB_REF,

            workflowRef:
                process.env.GITHUB_WORKFLOW_REF,

            workflowSha:
                process.env.GITHUB_WORKFLOW_SHA,

            commitSha:
                process.env.GITHUB_SHA,

            runId:
                process.env.GITHUB_RUN_ID,

            runAttempt:
                process.env.GITHUB_RUN_ATTEMPT
        }
    });

    // ---------- Verify Historical Retention Eligibility ----------

    if (
        context.executionType !== 'RELEASE_TAG' ||
        context.historicalRetentionEligible !== true
    ) {

        throw new Error(
            'Execution is not eligible for release archive retention.'
        );
    }

    // ---------- Build Release Archive ----------

    const archive = buildReleaseArchive({

        context,

        manifest,

        config: read(

            path.join(
                rootDir,
                '.github/config/official-reporting.json'
            )
        ),

        eventPayload: read(
            process.env.GITHUB_EVENT_PATH
        ),

        env: process.env

    }, policy);

    if (archive === null) {

        throw new Error(
            'Release-tag execution did not produce an eligible archive.'
        );
    }

    // ---------- Verify Release Tag Identity ----------

    if (
        archive.releaseTag !== context.releaseTag ||
        process.env.GITHUB_REF !==
            `refs/tags/${archive.releaseTag}` ||

        !new RegExp(
            securityConfig.releaseTagPattern
        ).test(archive.releaseTag)
    ) {

        throw new Error(
            'Release archive tag identity mismatch.'
        );
    }

    // ---------- Validate Historical Storage ----------

    const storeDir = path.join(

        rootDir,

        'official-history-store'
    );

    assertSafeDirectory(storeDir);

    const directory = path.join(

        storeDir,

        'release-archives'
    );

    fs.mkdirSync(directory, {

        recursive: true
    });

    assertSafeDirectory(directory);

    // ---------- Capture Existing Archive Integrity ----------

    const beforeInventory =
        createFileInventory(directory);

    // ---------- Resolve Safe Archive Filename ----------

    const filename =
        getArchiveFilename(archive.releaseTag);

    if (
        typeof filename !== 'string' ||
        path.basename(filename) !== filename ||
        filename.includes('/') ||
        filename.includes('\\') ||
        !filename.endsWith('.json')
    ) {

        throw new Error(
            'Invalid release archive filename.'
        );
    }

    const target = path.join(

        directory,

        filename
    );

    // ---------- Inspect Existing Archive ----------

    const targetStats = fs.lstatSync(target, {

        throwIfNoEntry: false
    });

    if (
        targetStats &&
        (
            targetStats.isSymbolicLink() ||
            !targetStats.isFile()
        )
    ) {

        throw new Error(
            'Invalid existing release archive.'
        );
    }

    const existing = targetStats

        ? read(target)

        : null;

    // ---------- Resolve Archive Update ----------

    const result = resolveArchiveUpdate(

        existing,

        archive
    );

    // ---------- Preserve First Valid Attempt ----------

    if (targetStats) {

        if (result.changed) {

            throw new Error(
                'Existing release archives cannot be overwritten.'
            );
        }

        console.log(
            `${archive.releaseTag}: ${result.reason}`
        );

        return;
    }

    if (!result.changed) {

        throw new Error(
            'New release archive creation was not authorized.'
        );
    }

    // ---------- Prepare New Archive ----------

    const temporary =

        `${target}.tmp-${process.pid}-${randomUUID()}`;

    let temporaryCreated = false;

    try {

        fs.writeFileSync(

            temporary,

            JSON.stringify(

                result.archive,

                null,

                2

            ) + '\n',

            { flag: 'wx' }
        );

        temporaryCreated = true;

        // ---------- Publish Without Overwriting ----------

        // Creating a hard link fails if the target
        // already exists. Unlike renameSync(), it
        // cannot replace an existing archive.

        fs.linkSync(

            temporary,

            target
        );

    } finally {

        if (temporaryCreated) {

            fs.unlinkSync(temporary);
        }
    }

    // ---------- Verify Existing Archive Integrity ----------

    const afterInventory =
        createFileInventory(directory);

    assertExistingArchivesPreserved(

        beforeInventory,

        afterInventory
    );

    console.log(
        `Release archive created: ${archive.releaseTag}`
    );
}

try {

    main();

} catch (error) {

    console.error(

        `Release archive rejected: ${error.message}`
    );

    process.exitCode = 1;
}