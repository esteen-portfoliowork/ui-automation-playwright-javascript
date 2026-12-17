const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { updateStore, validateStore, checksum, validatePolicy } = require('../core/persistent-history');
const { readHistoricalData } = require('../core/historical-data');
const policy = require('../../config/historical-retention.json');

const repo = 'owner/repo';
const now = '2026-12-17T10:00:00.000Z';
function record(id = '100', overrides = {}) {
    return {
        schemaVersion:'1.0.0', suiteId:'end-to-end', publicationId:'repo-' + id + '-1',
        repository:repo, runId:id, runAttempt:'1', runNumber:100,
        commitSha:'a'.repeat(40), runUrl:'https://github.com/' + repo + '/actions/runs/' + id,
        executionType:'SCHEDULED', eventName:'schedule', releaseTag:null,
        browser:'chromium', environment:'qa', status:'PASSED',
        total:10, passed:9, failed:0, flaky:0, skipped:1,
        passRate:90, failRate:0, flakyRate:0, durationSeconds:10,
        successful:true, generatedAt:'2026-12-17T09:00:00.000Z',
        ...overrides
    };
}
function release(id, overrides = {}) {
    return record(id, {executionType:'RELEASE_TAG', eventName:'push', releaseTag:'v0.8.0', ...overrides});
}
function first(previous = {runs:[]}, input = record(), settings = policy) {
    return updateStore({previous, legacy:true, record:input, policy:settings, now});
}
function next(previous, input, settings = policy, clock = now) {
    return updateStore({previous, record:input, policy:settings, now:clock});
}
function resign(store) {
    const {sha256, ...payload} = store;
    return {...payload, sha256:checksum(payload)};
}
function temp(t) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(),'persistent-history-'));
    t.after(() => fs.rmSync(d,{recursive:true,force:true}));
    return d;
}

test('PHS-001 migrates existing Ticket 10 history without losing eligible records', () => {
    const result = first({runs:[record('99')]});
    assert.equal(result.store.schemaVersion,'2.0.0');
    assert.equal(result.store.archives.length,2);
    assert.equal(result.store.runIndex.length,2);
    assert.equal(result.store.runs.length,2);
    validateStore(result.store,repo);
});
test('PHS-002 stored archives survive independently of workflow artifact files', t => {
    const file = path.join(temp(t),'store.json');
    fs.writeFileSync(file,JSON.stringify(first().store));
    const restored = JSON.parse(fs.readFileSync(file,'utf8'));
    const updated = next(restored,release('101'));
    assert.equal(updated.store.archives.length,2);
    assert.equal(updated.store.archives[1].releaseTag,'v0.8.0');
});
test('PHS-003 unchanged rerun preserves first valid attempt and checksum', () => {
    const previous = first().store;
    const result = next(previous,record('100',{runAttempt:'2',publicationId:'repo-100-2'}));
    assert.equal(result.changed,false);
    assert.equal(result.store,previous);
    assert.equal(result.store.archives[0].runAttempt,'1');
});
test('PHS-004 active history is bounded but archive survives outside active window', () => {
    const settings = {...policy,activeHistoryLimit:2};
    const previous = first({runs:[record('98'),record('99')]},record(),settings).store;
    assert.equal(previous.runs.length,2);
    assert.equal(previous.archives.length,3);
    assert.equal(previous.runIndex.length,3);
});
test('PHS-005 scheduled retention expires old records while retaining releases', () => {
    const old = '2025-01-01T00:00:00Z';
    const result = first({runs:[record('98',{generatedAt:old}),release('99',{generatedAt:old})]});
    assert.equal(result.pruned,1);
    assert.deepEqual(result.store.archives.map(r=>r.runId),['99','100']);
    assert.equal(result.store.runIndex.length,3);
});
test('PHS-006 an expired run cannot be reintroduced by a retry', () => {
    const old = '2025-01-01T00:00:00Z';
    const previous = first({runs:[record('99',{generatedAt:old})]}).store;
    const result = next(previous,record('99',{runAttempt:'2',publicationId:'repo-99-2'}));
    assert.equal(result.changed,false);
    assert.equal(result.store.archives.some(r=>r.runId==='99'),false);
});
test('PHS-007 duplicate execution also triggers time-based pruning when due', () => {
    const previous = first().store;
    const result = next(previous,record(),policy,'2028-01-01T00:00:00Z');
    assert.equal(result.changed,true);
    assert.equal(result.pruned,1);
    assert.equal(result.store.archives.length,0);
    assert.equal(result.store.runIndex.length,1);
});
test('PHS-008 corrupted JSON is rejected by readHistoricalData', t => {
    const file = path.join(temp(t),'store.json');
    fs.writeFileSync(file,'{ broken');
    assert.equal(readHistoricalData(file).valid,false);
});
test('PHS-009 checksum mismatch is detected', () => {
    const previous = structuredClone(first().store);
    previous.archives[0].total = 99;
    assert.throws(()=>validateStore(previous),/checksum mismatch/);
});
test('PHS-010 rechecks archive integrity even when checksum is recomputed', () => {
    const previous = structuredClone(first().store);
    previous.archives = [];
    previous.runs = [];
    assert.throws(()=>validateStore(resign(previous)),/archive is missing/);
});
test('PHS-011 rechecks active trend projection', () => {
    const previous = structuredClone(first().store);
    previous.runs = [];
    assert.throws(()=>validateStore(resign(previous)),/projection mismatch/);
});
test('PHS-012 cross-repository mixing is rejected', () => {
    assert.throws(()=>validateStore(first().store,'other/repo'),/structure/);
    assert.throws(()=>next(first().store,record('101',{repository:'other/repo',runUrl:'https://github.com/other/repo/actions/runs/101'})),/structure/);
});
test('PHS-013 invalid legacy data and duplicate run IDs are rejected', () => {
    assert.throws(()=>first({runs:[{total:10}]}));
    assert.throws(()=>first({runs:[record('99'),record('99')]}),/Duplicate/);
});
test('PHS-014 policy changes require intentional migration', () => {
    assert.throws(()=>next(first().store,record('101'),{...policy,activeHistoryLimit:3}),/policy migration/);
    assert.throws(()=>validatePolicy({...policy,releaseRetentionDays:30}),/Invalid/);
});
test('PHS-015 unsupported schema is rejected, not treated as legacy', () => {
    const previous = {...first().store,schemaVersion:'3.0.0'};
    assert.throws(()=>validateStore(previous),/Unsupported/);
});
test('PHS-016 historical consumers read valid active records and reject corrupt store', t => {
    const file = path.join(temp(t),'previous-summary.json');
    const previous = first().store;
    fs.writeFileSync(file,JSON.stringify(previous));
    assert.deepEqual(readHistoricalData(file).runs,previous.runs);
    previous.sha256 = 'bad';
    fs.writeFileSync(file,JSON.stringify(previous));
    assert.equal(readHistoricalData(file).valid,false);
    assert.deepEqual(readHistoricalData(file).runs,[]);
});
test('PHS-017 future timestamp and conflicting duplicate commit are rejected', () => {
    assert.throws(()=>first({runs:[]},record('100',{generatedAt:'2030-01-01T00:00:00Z'})),/future/);
    assert.throws(()=>next(first().store,record('100',{commitSha:'b'.repeat(40)})),/commitSha/);
});
test('PHS-018 Git non-fast-forward conflict preserves both concurrent records', t => {
    const d = temp(t);
    const remote = path.join(d,'remote.git');
    const a = path.join(d,'a');
    const b = path.join(d,'b');
    const git = (cwd, args, expected = 0) => {
        const r = spawnSync('git',args,{cwd,encoding:'utf8'});
        assert.equal(r.status,expected,r.stderr || r.stdout);
        return r.stdout;
    };
    git(d,['init','--bare',remote]);
    git(d,['clone',remote,a]);
    git(a,['config','user.name','Test']);
    git(a,['config','user.email','test@example.com']);
    git(a,['checkout','-b','qa-reporting-history']);
    const file = 'store.json';
    fs.writeFileSync(path.join(a,file),JSON.stringify(first().store));
    git(a,['add',file]); git(a,['commit','-m','initialize']);
    git(a,['push','origin','HEAD:refs/heads/qa-reporting-history']);
    git(d,['clone','-b','qa-reporting-history',remote,b]);
    git(b,['config','user.name','Test']); git(b,['config','user.email','test@example.com']);
    const append = (cwd,id) => {
        const full = path.join(cwd,file);
        const result = next(JSON.parse(fs.readFileSync(full,'utf8')),record(id));
        fs.writeFileSync(full,JSON.stringify(result.store));
        git(cwd,['add',file]); git(cwd,['commit','-m','retain '+id]);
    };
    append(a,'101'); append(b,'102');
    git(a,['push','origin','HEAD:refs/heads/qa-reporting-history']);
    const rejected = spawnSync('git',['push','origin','HEAD:refs/heads/qa-reporting-history'],{cwd:b,encoding:'utf8'});
    assert.notEqual(rejected.status,0);
    git(b,['fetch','origin','refs/heads/qa-reporting-history']);
    git(b,['reset','--hard','FETCH_HEAD']);
    append(b,'102');
    git(b,['push','origin','HEAD:refs/heads/qa-reporting-history']);
    git(a,['fetch','origin','refs/heads/qa-reporting-history']);
    const final = JSON.parse(git(a,['show','FETCH_HEAD:store.json']));
    validateStore(final,repo);
    assert.deepEqual(final.archives.map(r=>r.runId),['100','101','102']);
});

test('PHS-019 snapshot CLI cannot accept legacy content as canonical v2', t => {
    const d = temp(t);
    const file = path.join(d,'store.json');
    const cli = path.join(__dirname,'../reporting/validate-history-snapshot.js');
    const run = args => spawnSync(process.execPath,[cli,file,...args],{
        encoding:'utf8', env:{...process.env,GITHUB_REPOSITORY:repo}
    });
    fs.writeFileSync(file,JSON.stringify({runs:[record()]}));
    assert.notEqual(run([]).status,0);
    assert.equal(run(['--legacy']).status,0);
    fs.writeFileSync(file,JSON.stringify(first().store));
    assert.equal(run([]).status,0);
    assert.notEqual(run(['--legacy']).status,0);
});

test('PHS-020 first migration stages creation and legacy removal as a single Git commit', t => {
    const d = temp(t);
    const git = args => {
        const r = spawnSync('git',args,{cwd:d,encoding:'utf8'});
        assert.equal(r.status,0,r.stderr);
        return r.stdout;
    };
    git(['init']); git(['config','user.name','Test']); git(['config','user.email','test@example.com']);
    const legacy = 'history/previous-summary.json';
    const canonical = 'history/official-history-store.json';
    fs.mkdirSync(path.join(d,'history'));
    fs.writeFileSync(path.join(d,legacy),JSON.stringify({runs:[record('99')]}));
    git(['add',legacy]); git(['commit','-m','ticket 10']);
    const result = first(JSON.parse(fs.readFileSync(path.join(d,legacy),'utf8')));
    fs.writeFileSync(path.join(d,canonical),JSON.stringify(result.store));
    fs.unlinkSync(path.join(d,legacy));
    git(['add','--',canonical]);
    git(['ls-files','--error-unmatch',legacy]);
    git(['add','-u','--',legacy]);
    const staged = git(['diff','--cached','--name-status','--no-renames']);
    assert.match(staged,/A\s+history\/official-history-store.json/);
    assert.match(staged,/D\s+history\/previous-summary.json/);
    git(['commit','-m','migrate durable storage']);
    validateStore(JSON.parse(git(['show','HEAD:'+canonical])),repo);
    assert.equal(JSON.parse(git(['show','HEAD~1:'+legacy])).runs[0].runId,'99');
});

test('PHS bootstrap ends after three distinct retained runs, not rerun attempts', () => {
    const { calculateTestStabilityIndex } = require('../core/quality-scoring');
    assert.equal(calculateTestStabilityIndex([]).available, false);
    const one = first().store;
    assert.equal(calculateTestStabilityIndex(one.runs).available, false);
    const retry = next(one, record('100', { runAttempt:'2', publicationId:'repo-100-2' }));
    assert.equal(retry.store.runs.length, 1);
    const two = next(retry.store, record('101')).store;
    assert.equal(calculateTestStabilityIndex(two.runs).available, false);
    const three = next(two, record('102')).store;
    validateStore(three, repo);
    const stability = calculateTestStabilityIndex(three.runs);
    assert.equal(stability.available, true);
    assert.equal(stability.runsAnalyzed, 3);
    assert.equal(stability.score, 100);
});
