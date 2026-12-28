// Shared route for tests that do not require
// official multi-suite dashboard results.

async function mockUnavailableMultiSuiteDashboard(page) {

    await page.route(

        '**/data/multi-suite-dashboard.json',

        route => route.fulfill({

            status: 200,

            contentType: 'application/json',

            body: JSON.stringify({

                schemaVersion: '1.0.0',

                available: false,

                reason: 'Multi-suite results are not required for this fixture.'

            })
        })
    );
}

module.exports = {

    mockUnavailableMultiSuiteDashboard

};