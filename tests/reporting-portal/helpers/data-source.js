// Reporting Portal Data Source Annotation

const DATA_SOURCES = Object.freeze({

    FIXTURE: 'FIXTURE',

    LIVE: 'LIVE'
});

function identifyDataSource(
    testInfo,
    dataSource
) {

    if (
        !Object.values(DATA_SOURCES)
            .includes(dataSource)
    ) {

        throw new Error(
            `Unsupported portal data source: ${dataSource}`
        );
    }

    const existing = testInfo.annotations.find(
        annotation =>
            annotation.type === 'data-source'
    );

    if (existing) {

        if (
            existing.description !== dataSource
        ) {

            throw new Error(
                'Conflicting portal data source annotations.'
            );
        }

        return;
    }

    testInfo.annotations.push({

        type: 'data-source',

        description: dataSource
    });
}

module.exports = {

    DATA_SOURCES,

    identifyDataSource
};