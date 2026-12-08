const fs = require('node:fs');
const path = require('node:path');

function resolveReleaseExceptionFile(rootDir) {
    const candidates = [
        path.join(
            rootDir,
            '.github',
            'config',
            'release-exception.json'
        ),
        path.join(
            rootDir,
            'release-exception.json'
        )
    ];

    return candidates.find(filePath =>
        fs.existsSync(filePath)
    ) || null;
}

module.exports = {
    resolveReleaseExceptionFile
};