// Persist Versioned Release QA Archive

const fs = require('node:fs');
const path = require('node:path');

const {

    buildReleaseArchive,
    getArchiveFilename,
    resolveArchiveUpdate

} = require('../core/release-archive');

const read = file =>

    JSON.parse(
        fs.readFileSync(file, 'utf8')
    );

function main() {

    // Scheduled executions must not modify
    // release-specific archives.

    if (
        process.env.GITHUB_EVENT_NAME !== 'push' ||
        !process.env.GITHUB_REF?.startsWith('refs/tags/')
    ) {

        console.log(
            'Release archive skipped: not a release-tag execution.'
        );

        return;
    }

    const policy = read(
        '.github/config/release-archives.json'
    );

    if (policy.enabled === false) {

        console.log('Release archives are disabled.');

        return;
    }

    const archive = buildReleaseArchive({

        context: read(
            'official-reporting-results/execution-context.json'
        ),

        manifest: read(
            'official-reporting-results/multi-suite-manifest.json'
        ),

        config: read(
            '.github/config/official-reporting.json'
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

    const directory =

        'official-history-store/release-archives';

    fs.mkdirSync(directory, {

        recursive: true
    });

    const target = path.join(

        directory,

        getArchiveFilename(archive.releaseTag)
    );

    const existing = fs.existsSync(target)

        ? read(target)

        : null;

    const result = resolveArchiveUpdate(

        existing,

        archive
    );

    if (!result.changed) {

        console.log(

            `${archive.releaseTag}: ${result.reason}`
        );

        return;
    }

    const temporary =

        `${target}.tmp-${process.pid}`;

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

        fs.renameSync(temporary, target);

    } finally {

        if (fs.existsSync(temporary)) {

            fs.unlinkSync(temporary);
        }
    }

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