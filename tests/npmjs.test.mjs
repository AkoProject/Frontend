import assert from "node:assert/strict";
import childProcess from "node:child_process";
import {createHash} from "node:crypto";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import {upload} from "../scripts/npmjs.mjs";

function artifacts(t) {
    const dir = mkdtempSync(join(tmpdir(), 'ako-npmjs-test-'))
    t.after(() => rmSync(dir, {recursive: true, force: true}))
    const plan = ['base', 'adapter'].map(name => {
        const filename = name + '.tgz'
        writeFileSync(join(dir, filename), name)
        return {name: '@test/' + name, version: '1.0.0-dev.1', filename,
            integrity: 'sha512-' + createHash('sha512').update(name).digest('base64')}
    })
    writeFileSync(join(dir, 'release.json'), JSON.stringify(plan))
    return {dir, plan}
}

function registry(t, plan) {
    const published = new Map()
    t.mock.method(globalThis, 'fetch', async url => {
        const pkg = plan.find(it => url === 'https://registry.npmjs.org/' + encodeURIComponent(it.name) + '/' + it.version)
        assert.ok(pkg, url)
        if (!published.has(pkg.name)) return new Response(null, {status: 404})
        return Response.json({dist: {integrity: published.get(pkg.name)}})
    })
    return published
}

function oidc(t) {
    for (const key of ['ACTIONS_ID_TOKEN_REQUEST_URL', 'ACTIONS_ID_TOKEN_REQUEST_TOKEN']) {
        const original = process.env[key]
        process.env[key] = 'fixture'
        t.after(() => {
            if (original === undefined) delete process.env[key]
            else process.env[key] = original
        })
    }
}

test('npmjs 首次暂存和 OIDC 发布都使用清单内的 tarball，部分成功后按顺序续传', async t => {
    const {dir, plan} = artifacts(t)
    const published = registry(t, plan)
    const calls = []
    let failAdapter = true
    t.mock.method(childProcess, 'spawnSync', (cmd, args, options) => {
        const pkg = plan.find(it => args.includes(join(dir, it.filename)))
        assert.ok(pkg)
        const staging = args[0] === 'exec'
        assert.equal(cmd, 'npm')
        assert.equal(options.cwd, dir)
        const prefix = staging ? ['exec', '--yes', '--ignore-scripts', '--registry', 'https://registry.npmjs.org',
            '--package=npm@11.21.3', '--', 'npm', 'stage'] : []
        assert.deepEqual(args, [...prefix, 'publish', join(dir, pkg.filename), '--registry',
            'https://registry.npmjs.org', '--@test:registry=https://registry.npmjs.org', '--access', 'public', '--tag', 'latest', '--ignore-scripts'])
        calls.push(pkg.name)
        if (staging) return {status: 0}
        if (failAdapter && pkg === plan[1]) return {status: 1}
        published.set(pkg.name, pkg.integrity)
        // 服务器已经接受请求，客户端仍可能收到失败状态。
        return {status: pkg === plan[0] ? 1 : 0}
    })
    oidc(t)
    delete process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN
    await assert.rejects(upload('publish', dir), /id-token: write/)
    assert.deepEqual(calls, [])
    await upload('stage', dir)
    assert.deepEqual(calls.splice(0), ['@test/base', '@test/adapter'])
    assert.equal(published.size, 0)
    process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN = 'fixture'
    await assert.rejects(upload('publish', dir), /@test\/adapter.*上传失败/)
    assert.deepEqual(calls.splice(0), ['@test/base', '@test/adapter'])
    failAdapter = false
    await upload('publish', dir)
    assert.deepEqual(calls.splice(0), ['@test/adapter'])
    await upload('publish', dir)
    assert.deepEqual(calls, [])
})

test('npmjs 在上传前检测已有版本冲突、查询失败和本地 tarball 损坏', async t => {
    const {dir, plan} = artifacts(t)
    const npm = t.mock.method(childProcess, 'spawnSync', () => assert.fail('预检失败不应上传'))
    const published = registry(t, plan)
    published.set(plan[1].name, 'different')
    await assert.rejects(upload('stage', dir), /@test\/adapter.*内容不同/)
    globalThis.fetch.mock.mockImplementation(async () => new Response(null, {status: 503}))
    await assert.rejects(upload('stage', dir), /HTTP 503/)
    const queries = globalThis.fetch.mock.callCount()
    writeFileSync(join(dir, plan[1].filename), 'changed')
    await assert.rejects(upload('stage', dir), /adapter.tgz.*完整性/)
    assert.equal(globalThis.fetch.mock.callCount(), queries)
    assert.equal(npm.mock.callCount(), 0)
})
