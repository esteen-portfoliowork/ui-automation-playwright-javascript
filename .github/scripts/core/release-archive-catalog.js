// Release Archive Portal Catalog

const assert = require('node:assert/strict');

const {

    validateReleaseArchive

} = require('./release-archive');

function buildReleaseArchiveCatalog({

    archives,

    repository,

    generatedAt = new Date().toISOString()

}) {

    assert.ok(Array.isArray(archives));

    assert.match(
        repository,
        /^[^/\s]+\/[^/\s]+$/
    );

    assert.ok(
        Number.isFinite(Date.parse(generatedAt))
    );

    const seen = new Set();

    const releases = archives.map(archive => {

        validateReleaseArchive(archive);

        assert.equal(
            archive.repository,
            repository,
            'Archive repository mismatch.'
        );

        if (seen.has(archive.releaseTag)) {

            throw new Error(
                'Duplicate release archive tag.'
            );
        }

        seen.add(archive.releaseTag);

        return {

            releaseTag: archive.releaseTag,

            commitSha: archive.commitSha,

            publicationId: archive.publicationId,

            runId: archive.runId,

            runAttempt: archive.runAttempt,

            generatedAt: archive.generatedAt,

            status: archive.status,

            releaseUrl:

                `https://github.com/${repository}/releases/tag/` +
                encodeURIComponent(archive.releaseTag),

            runUrl:

                `https://github.com/${repository}/actions/runs/${archive.runId}`,

            suites: archive.history.suiteHistory.map(suite => ({

                suiteId: suite.suiteId,

                status: suite.status,

                metrics: {

                    total: suite.metrics.total,

                    passed: suite.metrics.passed,

                    failed: suite.metrics.failed,

                    flaky: suite.metrics.flaky,

                    skipped: suite.metrics.skipped,

                    passRate: suite.metrics.passRate,

                    failureRate: suite.metrics.failureRate,

                    flakyRate: suite.metrics.flakyRate,

                    skippedRate: suite.metrics.skippedRate,

                    durationMs: suite.metrics.durationMs
                }
            }))
        };
    });

    // Sort by execution timestamp, not by
    // lexicographical version string.

    releases.sort((a, b) =>

        Date.parse(b.generatedAt) -
        Date.parse(a.generatedAt) ||

        a.releaseTag.localeCompare(b.releaseTag)
    );

    return {

        schemaVersion: '1.0.0',

        repository,

        generatedAt,

        available: true,

        totalReleases: releases.length,

        releases
    };
}

module.exports = {

    buildReleaseArchiveCatalog
};