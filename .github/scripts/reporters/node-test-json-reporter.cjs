// Using .cjs explicitly identifies this reporter as CommonJS, regardless of the nearest package.json module configuration.
// Custom Structured Node.js Test Reporter

const {

    buildStructuredResults

} = require(
    '../core/reporting-integration-results'
);

// ---------- Custom JSON Reporter ----------

module.exports = async function* nodeTestJsonReporter(
    source
) {

    const events = [];

    for await (const event of source) {

        if (

            [
                'test:pass',

                'test:fail',

                'test:summary'
            ].includes(event.type)
        ) {

            events.push(event);
        }
    }

    const report = buildStructuredResults(
        events
    );

    yield JSON.stringify(

        report,

        null,

        2

    ) + '\n';
};