// Versioned Release Archive Rendering

const SUITE_NAMES = {

    'end-to-end': 'End-to-End',

    'reporting-integration': 'Reporting Integration',

    'reporting-portal': 'Reporting Portal'
};

// ---------- Presentation Helpers ----------

function createElement(tag, text, className) {

    const element = document.createElement(tag);

    if (text !== undefined) {

        element.textContent = String(text);
    }

    if (className) {

        element.className = className;
    }

    return element;
}

function formatMetric(value) {

    return Number.isFinite(value)

        ? value.toLocaleString()

        : 'N/A';
}

function formatPercentage(value) {

    return Number.isFinite(value)

        ? `${value.toFixed(2)}%`

        : 'N/A';
}

function formatDuration(value) {

    return Number.isFinite(value)

        ? `${(value / 1000).toFixed(2)}s`

        : 'N/A';
}

// ---------- Validate Public Dataset ----------

export function validateReleaseArchiveCatalog(data) {

    if (
        !data ||
        data.schemaVersion !== '1.0.0' ||
        data.available !== true ||
        !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(data.repository || '') ||
        !Number.isFinite(Date.parse(data.generatedAt)) ||
        !Array.isArray(data.releases) ||
        data.totalReleases !== data.releases.length
    ) {

        return false;
    }

    const seen = new Set();

    for (const release of data.releases) {

        if (
            !release ||
            typeof release.releaseTag !== 'string' ||
            !/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(release.releaseTag) ||
            seen.has(release.releaseTag) ||
            !/^[a-f0-9]{40}$/i.test(release.commitSha || '') ||
            !/^[1-9]\d*$/.test(release.runId || '') ||
            !/^[1-9]\d*$/.test(release.runAttempt || '') ||
            !Number.isFinite(Date.parse(release.generatedAt)) ||
            !['PASSED', 'FAILED'].includes(release.status) ||
            !Array.isArray(release.suites) ||
            release.suites.length !== 3
        ) {

            return false;
        }

        const ids = new Set();

        for (const suite of release.suites) {

            if (
                !suite ||
                !Object.hasOwn(SUITE_NAMES, suite.suiteId) ||
                ids.has(suite.suiteId) ||
                !['PASSED', 'FAILED'].includes(suite.status) ||
                !suite.metrics
            ) {

                return false;
            }

            for (const field of [
                'total', 'passed', 'failed', 'skipped'
            ]) {

                if (
                    !Number.isInteger(suite.metrics[field]) ||
                    suite.metrics[field] < 0
                ) {

                    return false;
                }
            }

            ids.add(suite.suiteId);
        }

        seen.add(release.releaseTag);
    }

    return true;
}

// ---------- Render Suite Results ----------

function renderSuite(suite) {

    const card = createElement(

        'article',

        undefined,

        'release-suite-card'
    );

    card.append(

        createElement(
            'h4',
            SUITE_NAMES[suite.suiteId]
        ),

        createElement(
            'p',
            `Execution status: ${suite.status}`
        )
    );

    const metrics = suite.metrics;

    const list = createElement(

        'dl',

        undefined,

        'release-suite-metrics'
    );

    const values = [

        ['Total tests', formatMetric(metrics.total)],

        ['Passed', formatMetric(metrics.passed)],

        ['Failed', formatMetric(metrics.failed)],

        ['Flaky', formatMetric(metrics.flaky)],

        ['Skipped', formatMetric(metrics.skipped)],

        ['Pass rate', formatPercentage(metrics.passRate)],

        ['Failure rate', formatPercentage(metrics.failureRate)],

        ['Flaky rate', formatPercentage(metrics.flakyRate)],

        ['Skipped rate', formatPercentage(metrics.skippedRate)],

        ['Duration', formatDuration(metrics.durationMs)]
    ];

    for (const [label, value] of values) {

        const item = createElement('div');

        item.append(

            createElement('dt', label),

            createElement('dd', value)
        );

        list.append(item);
    }

    card.append(list);

    return card;
}

// ---------- Render Selected Release ----------

export function renderReleaseArchive(

    container,

    release,

    repository

) {

    container.replaceChildren();

    if (!release) {

        container.append(

            createElement(
                'p',
                'No archived release selected.'
            )
        );

        return;
    }

    container.append(

        createElement(
            'h3',
            release.releaseTag
        ),

        createElement(
            'p',
            `Test execution status: ${release.status}`
        ),

        createElement(
            'p',
            `Commit SHA: ${release.commitSha}`,
            'release-archive-sha'
        ),

        createElement(
            'p',
            `Execution timestamp: ${new Date(release.generatedAt).toLocaleString()}`
        ),

        createElement(
            'p',
            `Retained attempt: ${release.runAttempt}`
        )
    );

    const links = createElement(

        'div',

        undefined,

        'release-archive-links'
    );

    const releaseLink = createElement(

        'a',

        'View GitHub Release'
    );

    releaseLink.href =

        `https://github.com/${repository}/releases/tag/` +

        encodeURIComponent(release.releaseTag);

    const runLink = createElement(

        'a',

        'View Original Workflow Run'
    );

    runLink.href =

        `https://github.com/${repository}/actions/runs/${release.runId}`;

    links.append(releaseLink, runLink);

    container.append(links);

    const suites = createElement(

        'div',

        undefined,

        'release-suite-grid'
    );

    for (const suite of release.suites) {

        suites.append(renderSuite(suite));
    }

    container.append(suites);
}

// ---------- Load Release Archives ----------

export async function initializeReleaseArchives() {

    const message = document.getElementById(

        'release-archive-message'
    );

    const controls = document.getElementById(

        'release-archive-controls'
    );

    const selector = document.getElementById(

        'release-archive-selector'
    );

    const content = document.getElementById(

        'release-archive-content'
    );

    if (!message || !controls || !selector || !content) {

        return;
    }

    controls.hidden = true;

    selector.replaceChildren();

    content.replaceChildren();

    selector.onchange = null;

    try {

        const response = await fetch(

            './data/release-archives.json',

            {
                cache: 'no-store',
                signal: AbortSignal.timeout(15000)
            }
        );

        if (!response.ok) {

            throw new Error(
                `Archive dataset request failed: ${response.status}`
            );
        }

        const data = await response.json();

        if (!validateReleaseArchiveCatalog(data)) {

            throw new Error(
                'Invalid release archive dataset.'
            );
        }

        if (data.releases.length === 0) {

            message.textContent =

                'No release QA archives have been retained yet.';

            return;
        }

        message.textContent =

            `${data.totalReleases} archived release(s).`;

        for (const release of data.releases) {

            const option = createElement(

                'option',

                release.releaseTag
            );

            option.value = release.releaseTag;

            selector.append(option);
        }

        selector.onchange = () => {

            const selected = data.releases.find(

                release =>

                    release.releaseTag === selector.value
            );

            renderReleaseArchive(

                content,

                selected,

                data.repository
            );
        };

        controls.hidden = false;

        selector.value = data.releases[0].releaseTag;

        selector.onchange();

    } catch (error) {

        controls.hidden = true;

        content.replaceChildren();

        message.textContent =

            'Release archive data is currently unavailable.';

        console.warn(

            'Release archive loading failed:',

            error.message
        );
    }
}