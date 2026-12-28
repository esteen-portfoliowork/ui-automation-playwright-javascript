// Official Publication Security Validation CLI

const fs = require('node:fs');
const path = require('node:path');

const {
    loadSecurityConfig,
    validateTrustedExecution,
    inspectPublicationFiles
} = require('./publication-security');

// ---------- Repository Paths ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

const OUTPUT_DIR = path.join(
    ROOT_DIR,
    'official-reporting-results'
);

const STAGE_DIR = path.join(
    OUTPUT_DIR,
    'pages'
);

const DIAGNOSTICS_FILE = path.join(
    OUTPUT_DIR,
    'publication-security.json'
);

// ---------- Diagnostic Output ----------

function writeDiagnostics(data) {

    fs.mkdirSync(
        OUTPUT_DIR,
        { recursive: true }
    );

    fs.writeFileSync(
        DIAGNOSTICS_FILE,
        JSON.stringify(data, null, 2),
        'utf8'
    );
}

// ---------- Security Validation ----------

function main() {

    const generatedAt = new Date().toISOString();

    try {

        if (process.env.GITHUB_ACTIONS !== 'true') {

            throw new Error(
                'Publication security CLI requires GitHub Actions.'
            );
        }

        const config = loadSecurityConfig(ROOT_DIR);

        const context = JSON.parse(
            fs.readFileSync(
                path.join(
                    OUTPUT_DIR,
                    'execution-context.json'
                ),
                'utf8'
            )
        );

        const identity = validateTrustedExecution({

            context,

            config,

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

        const approvedAssetsPath = path.join(
            ROOT_DIR,
            '.github',
            'config',
            'approved-publication-assets.json'
        );

        const approvedAssetHashes =
            fs.existsSync(approvedAssetsPath)

                ? JSON.parse(
                    fs.readFileSync(
                        approvedAssetsPath,
                        'utf8'
                    )
                )

                : {};

        const inspection = inspectPublicationFiles({

            stage: STAGE_DIR,

            approvedAssetHashes
        });

        writeDiagnostics({

            schemaVersion: '1.0.0',

            generatedAt,

            status: inspection.valid
                ? 'PASSED'
                : 'FAILED',

            identity,

            scannedFiles:
                inspection.scannedFiles,

            findingCount:
                inspection.findingCount,

            findings:
                inspection.findings
        });

        if (!inspection.valid) {

            console.error(
                'Publication security validation FAILED.'
            );

            console.error(
                `${inspection.findingCount} security finding(s).`
            );

            process.exitCode = 1;

            return;
        }

        console.log(
            'Publication security validation PASSED.'
        );

        console.log(
            `Scanned files: ${inspection.scannedFiles}`
        );

    } catch {

        // Do not print arbitrary exception messages.
        // They could contain sensitive values.

        writeDiagnostics({

            schemaVersion: '1.0.0',

            generatedAt,

            status: 'FAILED',

            findingCount: null,

            reason: 'SECURITY_VALIDATION_ERROR'
        });

        console.error(
            'Publication security validation could not be completed.'
        );

        process.exitCode = 1;
    }
}

if (require.main === module) {
    main();
}