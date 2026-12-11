import {

    $,
    createElement,
    setText

} from './data-utils.js';


import {

    REPORTING_SOURCES

} from './dashboard-validation.js';


// ==================================================
// 1. Supported Dashboard States
// ==================================================

export const DASHBOARD_STATES = Object.freeze({

    LOADING: 'loading',

    AVAILABLE: 'available',

    PARTIAL: 'partial',

    UNAVAILABLE: 'unavailable',

    ERROR: 'error'
});


// ==================================================
// 2. State Configuration
// ==================================================

const STATE_CONFIG = {

    loading: {

        label: 'Loading',

        message: 'Retrieving dashboard reporting data...'
    },

    available: {

        label: 'Reporting Data Available',

        message: 'All expected reporting sources are available.'
    },

    partial: {

        label: 'Partially Available',

        message: 'Some reporting sources or metrics are unavailable.'
    },

    unavailable: {

        label: 'Reporting Data Unavailable',

        message: 'No reporting sources are currently available.'
    },

    error: {

        label: 'Dashboard Error',

        message: 'Unable to load or validate dashboard data.'
    }
};


// ==================================================
// 3. Update Dashboard State
// ==================================================

export function setDashboardState(

    state,

    message = null

) {

    const config = STATE_CONFIG[state];

    if (!config) {

        throw new Error(
            `Unsupported dashboard state: ${state}`
        );
    }


    const container = $('dashboard-state');

    const loading = $('dashboard-loading');

    const retry = $('dashboard-retry');

    const content = $('dashboard-content');


    if (container) {

        container.dataset.state = state;
    }


    setText(

        'dashboard-status',

        config.label
    );


    setText(

        'dashboard-message',

        message ?? config.message
    );


    if (loading) {

        loading.hidden =
            state !== DASHBOARD_STATES.LOADING;
    }


    if (retry) {

        retry.hidden =
            state !== DASHBOARD_STATES.ERROR &&
            state !== DASHBOARD_STATES.UNAVAILABLE &&
            state !== DASHBOARD_STATES.PARTIAL;

        retry.disabled =
            state === DASHBOARD_STATES.LOADING;
    }


    // Hide previous reporting values during
    // loading and fatal errors.

    if (content) {

        content.hidden =

            state === DASHBOARD_STATES.LOADING ||

            state === DASHBOARD_STATES.ERROR ||

            state === DASHBOARD_STATES.UNAVAILABLE;
    }

    // Update refresh button visibility.
    updateDashboardActions(state);
}


// ==================================================
// 4. Determine Reporting Availability
// ==================================================

export function getDashboardAvailability(data) {

    const availability = data.availability ?? {};


    const sourceKeys =
        Object.keys(REPORTING_SOURCES);


    const availableCount = sourceKeys.filter(

        key => availability[key] === true

    ).length;


    const totalSources = sourceKeys.length;


    if (availableCount === 0) {

        return DASHBOARD_STATES.UNAVAILABLE;
    }


    const hasUnavailableMetrics = Object

        .values(data.metricAvailability ?? {})

        .some(value => value === false);


    if (
        availableCount < totalSources ||
        hasUnavailableMetrics
    ) {

        return DASHBOARD_STATES.PARTIAL;
    }


    return DASHBOARD_STATES.AVAILABLE;
}


// ==================================================
// 5. Render Reporting Source Availability
// ==================================================

export function renderSourceAvailability(data) {

    const host = $('reporting-sources');

    if (!host) {

        console.warn(
            'Reporting source container is missing.'
        );

        return;
    }


    host.replaceChildren();


    const availability = data.availability ?? {};


    const sources =
        Object.entries(REPORTING_SOURCES);


    let availableCount = 0;


    for (const [key, label] of sources) {

        const available =
            availability[key] === true;


        if (available) {

            availableCount++;
        }


        const row = createElement(

            'div',

            undefined,

            'source-status-row'
        );


        const name = createElement(

            'span',

            label
        );


        const status = createElement(

            'span',

            available
                ? 'Available'
                : 'Unavailable',

            available
                ? 'source-status-available'
                : 'source-status-unavailable'
        );


        row.append(name, status);


        host.append(row);
    }


    setText(

        'reporting-source-summary',

        `${availableCount} of ${sources.length} reporting sources available`
    );
}


// ==================================================
// 6. Render Dashboard Warnings
// ==================================================

export function renderDashboardWarnings(warnings = []) {

    const host = $('dashboard-warnings');

    if (!host) {

        console.warn(
            'Dashboard warning container is missing.'
        );

        return;
    }


    host.replaceChildren();


    const messages = Array.isArray(warnings)

        ? warnings.filter(

            value =>
                typeof value === 'string' &&
                value.trim()
        )

        : [];


    host.hidden = messages.length === 0;


    if (!messages.length) {

        return;
    }


    const heading = createElement(

        'h3',

        'Reporting Warnings'
    );


    const list = createElement('ul');


    for (const message of messages) {

        list.append(

            createElement('li', message)
        );
    }


    host.append(heading, list);
}

// ==================================================
// Dashboard refresh and retry action visibility
// ==================================================

function updateDashboardActions(state) {

    const refreshButton =
        document.getElementById('reload-dashboard');

    const retryButton =
        document.getElementById('dashboard-retry');

    // Allow refresh when reporting data is available.
    const canRefresh =
        state === DASHBOARD_STATES.AVAILABLE ||
        state === DASHBOARD_STATES.PARTIAL;

    // Allow retry when reporting data is unavailable.
    const canRetry =
        state === DASHBOARD_STATES.ERROR ||
        state === DASHBOARD_STATES.UNAVAILABLE;

    if (refreshButton) {
        refreshButton.hidden = !canRefresh;
        refreshButton.disabled = !canRefresh;
    }

    if (retryButton) {
        retryButton.hidden = !canRetry;
        retryButton.disabled = !canRetry;
    }

}