// Generate Release Archive Portal Dataset

const fs = require('node:fs');
const path = require('node:path');

const {

    getArchiveFilename

} = require('../core/release-archive');

const {

    buildReleaseArchiveCatalog

} = require('../core/release-archive-catalog');

const directory =

    process.env.QA_RELEASE_ARCHIVE_DIRECTORY ||

    'official-history-store/release-archives';

const outputFile =

    process.env.QA_RELEASE_ARCHIVE_OUTPUT ||

    'official-reporting-results/release-archives/release-archives.json';

try {

    const repository = process.env.GITHUB_REPOSITORY;

    const archives = [];

    // Missing storage must not be confused
    // with initialized storage containing no releases.

    if (!fs.existsSync(path.dirname(directory))) {

        throw new Error(
            'Release archive storage is unavailable.'
        );
    }

    if (fs.existsSync(directory)) {

        for (const entry of fs.readdirSync(directory, {

            withFileTypes: true

        })) {

            if (!entry.name.endsWith('.json')) {

                continue;
            }

            if (!entry.isFile()) {

                throw new Error(
                    'Invalid release archive file.'
                );
            }

            const archive = JSON.parse(

                fs.readFileSync(

                    path.join(directory, entry.name),

                    'utf8'
                )
            );

            if (
                entry.name !==
                getArchiveFilename(archive.releaseTag)
            ) {

                throw new Error(
                    'Release archive filename mismatch.'
                );
            }

            archives.push(archive);
        }
    }

    const catalog = buildReleaseArchiveCatalog({

        archives,

        repository
    });

    fs.mkdirSync(

        path.dirname(outputFile),

        { recursive: true }
    );

    fs.writeFileSync(

        outputFile,

        JSON.stringify(catalog, null, 2) + '\n'
    );

    console.log(

        `Release archive catalog generated: ${catalog.totalReleases} release(s).`
    );

} catch (error) {

    console.error(

        `Release archive catalog generation failed: ${error.message}`
    );

    process.exitCode = 1;
}