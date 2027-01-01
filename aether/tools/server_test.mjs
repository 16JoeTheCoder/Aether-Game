// Plays against the exported server (build/server) with real processes: node run.mjs server-test [crew|victory|fall|listen|load ...]
// Every scenario has its own server, port and user folder. Bots are tools/bot.gd.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dgram from 'node:dgram';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = path.join(GAME, '..', 'build', 'server', 'aether_server.x86_64');
const GODOT = process.env.GODOT ?? 'godot';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'aether-server-'));
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const children = new Set();
process.on('exit', () => children.forEach((p) => p.kill('SIGKILL')));

function start(cmd, args, home, env = {}) {
  fs.mkdirSync(home, { recursive: true });
  const p = spawn(cmd, args, { env: { ...process.env, XDG_DATA_HOME: home, ...env } });
  const it = { p, out: '', done: new Promise((r) => p.on('close', r)) };
  children.add(p);
  p.on('close', () => children.delete(p));
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { it.out += d; });
  it.until = async (what, seconds) => {
    for (let t = 0; t < seconds * 5; t++) { if (it.out.includes(what)) return true; await wait(0.2); }
    return false;
  };
  return it;
}

class Room {
  constructor(name, port) { this.name = name; this.port = port; this.home = path.join(TMP, name); this.bad = []; this.logs = []; }
  // Two cores, like the machine it is meant for.
  async open(...extra) {
    this.server = start('taskset', ['-c', '0,1', SERVER, '--headless', '--', `--port=${this.port}`, '--stats=5', ...extra], path.join(this.home, 'server'), { AETHER_PASSWORD: 'pw' });
    this.logs.push(['server', this.server]);
    this.want(await this.server.until('SERVER ready', 20), 'server did not start');
  }
  bot(token, hero, job, seconds, { password = 'pw', more = [] } = {}) {
    const b = start(GODOT, ['--headless', '--path', GAME, 'res://tools/bot.tscn', '--', ...more, `--join=127.0.0.1:${this.port}`, `--password=${password}`, `--token=${token}`, `--hero=${hero}`, `--job=${job}`, `--seconds=${seconds}`], path.join(this.home, token));
    this.logs.push([token, b]);
    return b;
  }
  want(ok, what) { if (!ok) this.bad.push(what); return ok; }
  async close() { this.server.p.kill('SIGKILL'); await this.server.done; }
  end() {
    // A dying server cuts its players off: those lines are expected, a script error never is.
    for (const [who, l] of this.logs) for (const m of new Set(l.out.match(/SCRIPT ERROR.*\n.*/g) ?? [])) this.bad.push(`${who}: ${m.replace(/\s+/g, ' ')}`);
    for (const [who, l] of this.logs) for (const m of [...new Set(l.out.match(/^ERROR: .*/gm) ?? [])].slice(0, 5)) console.log(`  note ${this.name}/${who}: ${m}`);
    fs.mkdirSync(path.join(TMP, 'logs'), { recursive: true });
    this.logs.forEach(([who, l], i) => fs.writeFileSync(path.join(TMP, 'logs', `${this.name}-${i}-${who}.log`), l.out));
    console.log(`SERVER TEST ${this.name}: ${this.bad.length ? 'FAILED\n  ' + this.bad.join('\n  ') : 'ok'}`);
    return this.bad.length === 0;
  }
}
/** A bad line: every packet waits 60 to 110 ms each way and one in fifty is lost. */
function badLine(from, to) {
  const front = dgram.createSocket('udp4'), backs = new Map();
  const late = (send) => { if (Math.random() > 0.02) setTimeout(send, 60 + Math.random() * 50); };
  front.on('message', (msg, who) => {
    const key = `${who.address}:${who.port}`;
    if (!backs.has(key)) {
      const back = dgram.createSocket('udp4');
      back.on('message', (m) => late(() => front.send(m, who.port, who.address)));
      backs.set(key, back);
    }
    late(() => backs.get(key).send(msg, to, '127.0.0.1'));
  });
  front.bind(from, '127.0.0.1');
  return () => { for (const s of [front, ...backs.values()]) try { s.close(); } catch { /* already shut */ } };
}
const last = (b) => b.out.match(/LEAVING (.*)/)?.[1] ?? '';
const first = (b) => b.out.match(/\| (hero=.*)/)?.[1] ?? '';
const field = (line, key) => line.match(new RegExp(`(?:^| )${key}=(\\([^)]*\\)|\\S+)`))?.[1];

const scenarios = {
  async crew() {
    const r = new Room('crew', 7801);
    await r.open();
    const anna = r.bot('tok_anna', 1, 'launch,walk', 30);
    await anna.until(' IN', 15);
    const wrong = r.bot('tok_eve', 2, 'stay', 3, { password: 'wrong' });
    const ben = r.bot('tok_ben', 1, 'walk,ping', 17, { more: ['--refit'] });
    await ben.done;
    r.want(wrong.out.includes('wrong password'), 'the wrong password was not told so');
    r.want(field(last(ben), 'hero') !== '1' && last(ben) !== '', `two players on one hero: ${last(ben)}`);
    r.want(last(ben).includes('Tempest@'), 'ben does not see anna');
    const back = r.bot('tok_ben', 4, 'stay', 4);
    await Promise.all([back.done, anna.done, wrong.done]);
    for (const k of ['hero', 'mk', 'aug', 'hp']) r.want(field(first(back), k) === field(last(ben), k), `ben came back with ${k} ${field(first(back), k)}, left with ${field(last(ben), k)}`);
    r.want(/aug=[1-9]/.test(last(ben)), 'ben never got his refit');
    const hash = r.server.out.match(/layout hash (\d+)/)?.[1];
    r.want(hash && [anna, ben, back].every((b) => field(last(b), 'hash') === hash), 'the islands differ');
    // The power goes out; the run comes back.
    await wait(1);
    await r.close();
    // The server's own clock: what a leaving player last saw can be many seconds old.
    const clock = (state) => Number(r.server.out.match(new RegExp(`SERVER ${state}, run clock ([\\d.]+)`, 'g'))?.at(-1).match(/[\d.]+(?= ?$)/)?.[0]);
    const t = clock('asleep');
    await r.open();
    r.want(r.server.out.includes('SERVER resumed'), 'the server did not resume');
    r.want(r.server.out.includes(`layout hash ${hash}`), 'the resumed island differs');
    await wait(5);
    const a2 = r.bot('tok_anna', 3, 'stay', 6), c2 = r.bot('tok_cleo', 0, 'stay', 6);
    await Promise.all([a2.done, c2.done]);
    for (const k of ['hero', 'mk', 'hash', 'at']) r.want(field(first(a2), k) === field(last(anna), k), `after the restart anna has ${k} ${field(first(a2), k)}, had ${field(last(anna), k)}`);
    const t2 = clock('awake');
    r.want(t > 0 && Math.abs(t2 - t) < 0.5, `the clock ran while nobody was there: ${t} to ${t2}`);
    r.want(field(first(c2), 'hero') === '0', `cleo wanted the free hero 0, got ${field(first(c2), 'hero')}`);
    await r.close();
    return r.end();
  },
  // Tempest on a client, a friend beside him, a third who comes in late; the server owns the Odinforce.
  async odin() {
    const r = new Room('odin', 7813);
    await r.open();
    const thor = r.bot('tok_thor', 1, 'launch,odin', 20);
    await thor.until('run started', 30);
    const ben = r.bot('tok_ben', 2, 'odin_watch', 20);
    await thor.until('ODIN on', 40);
    const late = r.bot('tok_cleo', 3, 'odin_late', 4);
    await Promise.all([thor.done, ben.done, late.done]);
    r.want(thor.out.includes('HAMMER out=true home=true'), 'the hammer did not fly and return');
    r.want(/ODIN on=true mult=1\.[1-9]/.test(thor.out), 'the server never granted the Odinforce');
    r.want(thor.out.includes('ODIN over=true'), 'the Odinforce never ended for its owner');
    r.want(ben.out.includes('WATCH hammer=true'), 'the friend never saw the hammer fly');
    r.want(ben.out.includes('WATCH on=true helmet=true') && ben.out.includes('WATCH over=true helmet=false'), 'the friend did not see it start and end');
    r.want(late.out.includes('LATE sees=true'), 'the late joiner does not see the Odinforce');
    await r.close();
    return r.end();
  },
  // Skein on a friend's machine over a bad line: her host sees how she travels, believes a real kick and no lie.
  async skein() {
    const r = new Room('skein', 7814);
    badLine(7815, 7814);
    const host = r.bot('tok_anna', 0, 'launch,skein_watch', 20, { more: ['--host=7814'] });
    await host.until('run started', 40);
    const ann = r.bot('tok_ben', 2, 'skein', 20, { more: ['--join=127.0.0.1:7815'] });
    await host.until('WATCH modes', 75);
    await Promise.all([host.done, ann.done]);
    for (const b of [ann, host]) console.log([...b.out.matchAll(/((?:SKEIN|WATCH) .*)/g)].map((m) => '  ' + m[1]).join('\n'));
    for (const mode of ['SKIP', 'GLIDE', 'AIRBORNE']) {
      r.want(new RegExp(`SKEIN modes=\\S*${mode}`).test(ann.out), `she never did ${mode}`);
      r.want(new RegExp(`WATCH modes=\\S*${mode}`).test(host.out), `her host never saw ${mode}`);
    }
    r.want(Number(host.out.match(/line=(\d+)%/)?.[1]) > 80, 'her host does not see the line');
    const blows = (host.out.match(/blows at=(\S*)/)?.[1] ?? '').split(',').filter(Boolean).map(Number);
    r.want(blows.every((d) => d < 25), 'the host believed a kick from ninety metres up');
    r.want(blows.length > 0 && blows.length <= 3, `${blows.length} of her kicks did damage`);
    r.want(Number(host.out.match(/seen=(\d+)/)?.[1]) < 75, 'her host thinks she is faster than she can be');
    return r.end();
  },
  async victory() {
    const r = new Room('victory', 7802);
    await r.open();
    const anna = r.bot('tok_anna', 1, 'launch,bosses,summary,new_run,launch', 20);
    await anna.until('run started', 30);
    const ben = r.bot('tok_ben', 2, 'stay', 95);
    await Promise.all([anna.done, ben.done]);
    r.want((anna.out.match(/BOSS \w+ down=true/g) ?? []).length === 8, `bosses down: ${(anna.out.match(/BOSS .*/g) ?? []).join(' | ')}`);
    r.want(anna.out.includes('RUN OVER victory=true') && ben.out.includes('RUN OVER victory=true'), 'no victory for both');
    r.want(anna.out.includes('back in the lobby: true'), 'no way back to the lobby');
    r.want((r.server.out.match(/layout hash/g) ?? []).length === 2, 'no second run on the same server');
    r.want(Number(field(last(anna), 'beaten')) === 0 && field(last(anna), 'phase') === '1', `the second run is not fresh: ${last(anna)}`);
    await r.close();
    return r.end();
  },
  async fall() {
    const r = new Room('fall', 7803);
    await r.open();
    const anna = r.bot('tok_anna', 1, 'launch,fall', 45);
    await anna.until('run started', 30);
    const ben = r.bot('tok_ben', 2, 'stay', 28);
    await ben.until(' IN', 20);
    await anna.until('village fell', 30);
    const late = r.bot('tok_cleo', 3, 'stay', 3);
    await late.done;
    r.want(late.out.includes('village has fallen'), 'a new player was let in after the fall');
    await Promise.all([anna.done, ben.done]);
    r.want(anna.out.includes('village fell: true'), 'the village would not fall');
    r.want(!fs.existsSync(path.join(r.home, 'server')) || !fs.readdirSync(path.join(r.home, 'server'), { recursive: true }).some((f) => String(f).endsWith('run_save.dat')), 'a lost run left a save');
    await wait(1);
    const next = r.bot('tok_dora', 4, 'launch', 8);
    await next.done;
    r.want(next.out.includes('run started: true') && next.out.includes('captain=true'), 'no new run after the lost one');
    await r.close();
    return r.end();
  },
  // Squad screen e2e: dedicated server (peer 1 has no hero), wrong password rejected, host/captain + joiner pick, ready, deploy & late join.
  async squad() {
    const r = new Room('squad', 7812);
    await r.open();
    const bad = r.bot('tok_bad', 0, 'stay', 3, { password: 'wrong', more: ['--name=Intruder'] });
    const alpha = r.bot('tok_alpha', 0, 'squad_ready,squad_deploy,stay', 26, { more: ['--name=AlphaLead', '--expect=2'] });
    await alpha.until(' IN', 20);
    const bravo = r.bot('tok_bravo', 0, 'squad_ready,stay', 26, { more: ['--name=BravoTwo', '--pick=2', '--expect=2'] });
    await alpha.until('run_started=true', 45);
    const late = r.bot('tok_charlie', 3, 'stay', 8, { more: ['--name=CharlieLate'] });
    await Promise.all([bad.done, alpha.done, bravo.done, late.done]);
    r.want(bad.out.includes('wrong password'), 'wrong password was not rejected');
    const sqA = alpha.out.match(/SQUAD (.*)/)?.[1] ?? '';
    const sqB = bravo.out.match(/SQUAD (.*)/)?.[1] ?? '';
    r.want(sqA.includes('slots=5 occupied=2') && sqB.includes('slots=5 occupied=2'), `5-slot squad sync failed: A=[${sqA}] B=[${sqB}]`);
    r.want(sqA.includes('AlphaLead:') && sqA.includes('BravoTwo:2:host=false:ready=true'), `squad names/picks/ready mismatch: ${sqA}`);
    r.want(!/peer=1(?:[,\]]|$)/.test(sqA), `dedicated server peer 1 leaked into squad slots: ${sqA}`);
    r.want(alpha.out.includes('squad deploy=true run_started=true'), 'captain squad_deploy did not start run');
    const hashA = field(last(alpha), 'hash');
    const hashB = field(last(bravo), 'hash');
    const hashL = field(last(late), 'hash');
    r.want(hashA && hashA === hashB && hashA === hashL, `island hashes differ: A=${hashA} B=${hashB} late=${hashL}`);
    await r.close();
    return r.end();
  },
  // Somebody hosts from their own game, a friend joins, the host leaves.
  async listen() {
    const r = new Room('listen', 7805);
    const anna = r.bot('tok_anna', 1, 'launch,walk', 26, { more: ['--host=7805'] });
    await anna.until(' IN', 15);
    const ben = r.bot('tok_ben', 1, 'walk', 45);
    await ben.until('stay |', 25);
    r.want(/others=\["Petrel@/.test(ben.out) && /others=\["Tempest@/.test(anna.out), 'host and friend do not see each other');
    r.want(field(first(ben), 'hash') === field(last(anna) || (anna.out.match(/walk \| (.*)/)?.[1] ?? ''), 'hash'), 'the islands differ');
    await anna.done;
    r.want(await ben.until('NET Connection to the server lost', 65), 'the friend was not told that the host left');
    await wait(2);
    ben.p.kill('SIGKILL');
    await ben.done;
    return r.end();
  },
  // Two aboard one plane over a bad line, a third joins while it is in the air.
  async plane() {
    const r = new Room('plane', 7806);
    await r.open();
    badLine(7807, 7806);
    const more = ['--join=127.0.0.1:7807'];
    const anna = r.bot('tok_anna', 1, 'launch,pilot', 62, { more });
    await anna.until('run started', 30);
    const ben = r.bot('tok_ben', 2, 'ride', 55, { more });
    await anna.until('PLANE', 60);
    const cleo = r.bot('tok_cleo', 3, 'look', 8, { more });
    await Promise.all([anna.done, ben.done, cleo.done]);
    const seen = [anna, ben, cleo].map((b) => [...b.out.matchAll(/PLANE (.*)/g)].map((m) => m[1]));
    console.log(seen.flat().map((x) => '  ' + x).join('\n'));
    r.want(anna.out.includes('at the yoke: true'), 'nobody at the yoke');
    r.want(seen[0].length === 2 && seen[1].length === 1 && seen[2].length === 1, 'somebody saw no plane');
    r.want(Number(field(seen[0][0] ?? '', 'top')) > 25 && field(seen[0][1] ?? '', 'mode') === '2', 'it did not fly on by itself');
    for (const x of [...seen[0], ...seen[1]]) r.want(field(x, 'lost') === '0' && Number(field(x, 'jolt')) < 1.2, `a rider fell out or the flight stuttered: ${x}`);
    r.want(field(seen[2][0] ?? '', 'crew') === '2' && Number(field(seen[2][0] ?? '', 'top')) > 25, 'the late one does not see the plane in the air');
    await r.close();
    return r.end();
  },
  // One kicks, one is the ball. The tally waits for whoever comes back.
  async comedy() {
    const r = new Room('comedy', 7808);
    await r.open();
    const anna = r.bot('tok_anna', 0, 'launch,boot', 58);
    await anna.until('run started', 30);
    const ben = r.bot('tok_ben', 1, 'ball', 20);
    await ben.done;
    const back = r.bot('tok_ben', 1, 'tally', 3);
    await Promise.all([back.done, anna.done]);
    r.want(anna.out.includes('punt'), `no hint to punt: ${anna.out.match(/HINT.*/)?.[0]}`);
    r.want(ben.out.includes('PUNTED true'), 'the kick did not move him');
    r.want(ben.out.includes('CAUGHT true'), 'nobody caught him');
    const tally = JSON.parse(back.out.match(/TALLY (.*)/)?.[1] ?? '{}');
    console.log('  ' + JSON.stringify(tally));
    r.want(tally.punted === 1 && tally.caught === 1 && tally.ragdolls >= 2, 'the tally was lost on the way');
    await r.close();
    return r.end();
  },
  // Everybody sees the same scenes and the same cards, on a line that loses packets.
  async scenes() {
    const r = new Room('scenes', 7810);
    await r.open();
    badLine(7811, 7810);
    const more = ['--join=127.0.0.1:7811', '--scenes=watch'];
    const anna = r.bot('tok_anna', 1, 'launch,scenes', 3, { more: [...more, '--lead=yes'] });
    await anna.until('run started', 30);
    const ben = r.bot('tok_ben', 2, 'scenes', 3, { more });
    await Promise.all([anna.done, ben.done]);
    const saw = [anna, ben].map((b) => [...b.out.matchAll(/SCENE (.*)/g)].map((m) => m[1]));
    const cards = [anna, ben].map((b) => [...b.out.matchAll(/CARDS (.*)/g)].map((m) => m[1]));
    console.log('  ' + saw.map((x) => x.join(' ; ')).join('\n  ') + '\n  ' + cards.map((x) => x.join(' ; ')).join('\n  '));
    r.want(saw[0].length >= 3 && Math.abs(saw[0].length - saw[1].length) <= 1, `scenes ${saw[0].length} and ${saw[1].length}`);
    r.want(saw.flat().every((x) => Number(field(x, 's')) < 15 && Number(field(x, 'lost')) === 0), 'a scene hung, or somebody was hurt in one');
    r.want(cards[0].length === 2 && cards[0].join() === cards[1].join() && cards[0].every((c) => c.startsWith('2 ')), 'the cards differ');
    return (await r.close(), r.end());
  },
  // The whole compressed run, ten minutes: only by name.
  async quick() {
    const r = new Room('quick', 7809);
    await r.open('--quick-test');
    const anna = r.bot('tok_anna', 0, 'launch,roam', 5, { more: ['--fight=570'] });
    await anna.until('run started', 30);
    const ben = r.bot('tok_ben', 1, 'fight', 5, { more: ['--fight=560'] });
    await Promise.all([anna.done, ben.done]);
    for (const b of [anna, ben]) r.want(/RUN OVER/.test(b.out) || Number(field(last(b), 't')) > 540, `stopped early: ${last(b)}`);
    console.log('  ' + last(anna));
    await r.close();
    return r.end();
  },
  async load() {
    const r = new Room('load', 7804);
    await r.open();
    const anna = r.bot('tok_a', 0, 'launch,bosses', 60);
    await anna.until('run started', 30);
    const crew = [1, 2, 3, 4].map((h) => r.bot(`tok_${h}`, h, 'roam', 50, { more: ['--fight=45'] }));
    const cpu = () => { const f = fs.readFileSync(`/proc/${r.server.p.pid}/stat`, 'utf8').split(') ')[1].split(' '); return (Number(f[11]) + Number(f[12])) / 100; };
    await wait(20);
    const c0 = cpu(); await wait(30); const used = (cpu() - c0) / 30;
    await Promise.all([anna.done, ...crew.map((b) => b.done)]);
    const rows = [...r.server.out.matchAll(/STATS players=5 (.*)/g)].map((m) => m[1]);
    console.log(rows.map((x) => '  ' + x).join('\n'));
    const peak = Math.max(...[...r.server.out.matchAll(/peak_mb=(\d+)/g)].map((m) => Number(m[1])));
    const slow = rows.slice(1).map((x) => Number(field(x, 'ticks_per_s')));
    console.log(`  cpu ${(used * 100).toFixed(0)}% of one core, peak ${peak} MB, slowest ${Math.min(...slow)} ticks/s`);
    r.want(rows.length > 2, 'never five players at once');
    r.want(peak <= 1200, `peak memory ${peak} MB, the limit is 1200`);
    r.want(slow.every((t) => t > 57), 'the tick rate dropped');
    await r.close();
    return r.end();
  },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenarios).filter((n) => n !== 'quick');
const ok = (await Promise.all(names.map((n) => scenarios[n]()))).every(Boolean);
console.log(`${ok ? 'SERVER TEST PASSED' : 'SERVER TEST FAILED'}  logs: ${path.join(TMP, 'logs')}`);
process.exit(ok ? 0 : 1);
