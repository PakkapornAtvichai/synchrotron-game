// Level definitions for Module 1. Every level is built from an exact
// "solution" path (straights + bends) so the target is guaranteed reachable;
// test.html checks that each solution really wins in the physics core.
import { beam, BRHO_COEF, dirOf, leftOf } from './physics.js';

const deg = (d) => (d * Math.PI) / 180;

/** Walk a path of straights and bends, producing exact magnet layouts. */
class PathBuilder {
  constructor(x, z, heading, E) {
    this.x = x; this.z = z; this.h = heading;
    this.p = beam(E).p;
    this.magnets = [];
  }
  straight(len) {
    const d = dirOf(this.h);
    this.x += d[0] * len; this.z += d[2] * len;
    return this;
  }
  /** Rectangular magnet whose entry face is perpendicular to the beam. */
  bendPerp(theta, L, W) {
    const sg = Math.sign(theta), a = Math.abs(theta);
    const rho = L / Math.sin(a);
    const d = rho * (1 - Math.cos(a));
    const f = dirOf(this.h), n = leftOf(this.h);
    this.magnets.push({
      x: this.x + f[0] * L / 2 + sg * n[0] * d / 2,
      z: this.z + f[2] * L / 2 + sg * n[2] * d / 2,
      angle: this.h, length: L, width: W,
      B: (sg * BRHO_COEF * this.p) / rho,
    });
    this.x += f[0] * L + sg * n[0] * d;
    this.z += f[2] * L + sg * n[2] * d;
    this.h += theta;
    return this;
  }
  /** Rectangular magnet with symmetric entry/exit (θ/2 each side), as in a ring. */
  bendSym(theta, L, W) {
    const sg = Math.sign(theta), a = Math.abs(theta);
    const rho = L / (2 * Math.sin(a / 2));
    const sag = rho * (1 - Math.cos(a / 2));
    const axis = this.h + theta / 2;
    const f = dirOf(axis), n = leftOf(axis);
    const qx = this.x + f[0] * L, qz = this.z + f[2] * L;
    this.magnets.push({
      x: (this.x + qx) / 2 - sg * n[0] * sag / 2,
      z: (this.z + qz) / 2 - sg * n[2] * sag / 2,
      angle: axis, length: L, width: W,
      B: (sg * BRHO_COEF * this.p) / rho,
    });
    this.x = qx; this.z = qz;
    this.h += theta;
    return this;
  }
}

// ---------------------------------------------------------------- Level 1
function level1() {
  const E = 1.2, L = 2.0, W = 1.4;
  const start = { x: -6, z: 1, heading: 0 };
  const pb = new PathBuilder(start.x, start.z, start.heading, E)
    .straight(3).bendPerp(deg(30), L, W).straight(4.5);
  const sol = pb.magnets;
  return {
    id: 1,
    title: 'เลี้ยวเข้าเป้า',
    brief: 'ลำอิเล็กตรอนพลังงาน 1.2 GeV วิ่งเป็นเส้นตรง แต่เป้าอยู่เฉียงไปทางซ้าย ปรับความเข้มสนาม B ของแม่เหล็กเลี้ยวลำ ให้อิเล็กตรอนเลี้ยวพอดี',
    goal: 'ปรับ B ของแม่เหล็กตัวเดียวให้อิเล็กตรอนเข้าเป้า',
    hints: [
      'แรงลอเรนซ์ F = q v × B ตั้งฉากกับความเร็วเสมอ อิเล็กตรอนจึงเลี้ยวเป็นส่วนโค้งของวงกลม',
      'B มากขึ้น → รัศมีวงเลี้ยว ρ = 3.3356 p / B เล็กลง → เลี้ยวมากขึ้น',
      'ลองกลับเครื่องหมาย B ดู อิเล็กตรอนจะเลี้ยวไปอีกทาง',
    ],
    lesson: 'สังเกตว่า |v| คงที่ตลอดทาง แม่เหล็กไม่ได้ดูดอิเล็กตรอนเข้าหา และไม่ได้ทำให้ช้าลง มันแค่เปลี่ยนทิศ',
    stages: [{ E }],
    magnetSize: { length: L, width: W },
    inventory: 0,
    preplaced: [{ ...sol[0], B: 0, lockPos: true }],
    girders: [],
    obstacles: [],
    start,
    target: { x: pb.x, z: pb.z, r: 0.45 },
    goalType: 'target',
    bounds: { minX: -8, maxX: 6, minZ: -5, maxZ: 4 },
    view: { x: -1, z: -0.5, zoom: 46 },
    predictDefault: true,
    solution: [{ magnets: sol }],
  };
}

// ---------------------------------------------------------------- Level 2
function level2() {
  const E = 1.2, L = 1.6, W = 1.2;
  const start = { x: -8, z: 0, heading: 0 };
  const pb = new PathBuilder(start.x, start.z, start.heading, E)
    .straight(2.5).bendPerp(deg(30), L, W).straight(2.0).bendPerp(deg(-30), L, W).straight(3.5);
  return {
    id: 2,
    title: 'ออกแบบเส้นทาง',
    brief: 'มีผนังกั้นรังสีขวางแนวลำแสง และช่องรับลำแสงต้องการให้อิเล็กตรอนเข้ามาตรงแนว (ทิศ +x) วางแม่เหล็กเองได้สูงสุด 3 ตัว',
    goal: 'พาอิเล็กตรอนหลบผนัง แล้วเข้าช่องรับในทิศตรง (คลาดได้ ±6°)',
    hints: [
      'ลากแม่เหล็กจากถาดด้านล่างไปวาง ลากเพื่อย้าย กดปุ่มข้างแม่เหล็กหรือ Q / E เพื่อหมุน',
      'ถ้าเลี้ยวซ้ายด้วยตัวแรก แล้วเลี้ยวขวาเท่ากันด้วยตัวที่สอง ลำแสงจะขนานกับแนวเดิมแต่เลื่อนออกด้านข้าง (dogleg)',
      'B ติดลบ = สนามชี้ลง แรงจึงกลับทิศ อิเล็กตรอนเลี้ยวขวา',
    ],
    lesson: 'การจัดแม่เหล็กให้เลี้ยวสลับทิศ (Dogleg) ช่วยเลื่อนแนวลำอนุภาคให้หลบอุปกรณ์ โดยรักษาทิศทางเดิม',
    stages: [{ E }],
    magnetSize: { length: L, width: W },
    inventory: 3,
    preplaced: [],
    girders: [],
    obstacles: [
      { x: 1.0, z: 0.6, angle: 0, length: 0.8, width: 2.4 },
      { x: -2.2, z: 1.6, angle: 0, length: 1.2, width: 1.2 },
      { x: -1.2, z: -3.6, angle: 0, length: 3.0, width: 0.6 },
    ],
    start,
    target: { x: pb.x, z: pb.z, r: 0.4, heading: 0, headingTol: deg(6) },
    goalType: 'target',
    bounds: { minX: -10, maxX: 5, minZ: -5, maxZ: 4 },
    view: { x: -2.5, z: -0.5, zoom: 42 },
    predictDefault: false,
    solution: [{ magnets: pb.magnets }],
  };
}

// ---------------------------------------------------------------- Level 3
function level3() {
  const L = 1.8, W = 1.6;
  const start = { x: -8, z: 3, heading: 0 };
  const mk = (E) => new PathBuilder(start.x, start.z, start.heading, E)
    .straight(2).bendPerp(deg(45), L, W).straight(2.5).bendPerp(deg(45), L, W).straight(3);
  const low = mk(0.6), high = mk(1.2);
  return {
    id: 3,
    title: 'เพิ่มพลังงาน',
    brief: 'ทีมตั้งแม่เหล็กไว้แล้วสำหรับลำ 0.6 GeV ลองยิงดูก่อน จากนั้นเครื่องเร่งจะเพิ่มพลังงานเป็น 1.2 GeV ตำแหน่งแม่เหล็กล็อกไว้ ปรับได้แค่ B',
    goal: 'ขั้นที่ 1: ยิงที่ 0.6 GeV · ขั้นที่ 2: ปรับ B ให้ลำ 1.2 GeV ไปถึงเป้า',
    hints: [
      'ทางโค้งเดิมต้องการรัศมี ρ เท่าเดิม และ ρ = Bρ / B',
      'ค่าความแข็งเกร็งแม่เหล็ก Bρ = 3.3356 × p เพิ่มตามโมเมนตัม',
      'ที่พลังงานระดับนี้ เมื่อพลังงานเพิ่มเป็น 2 เท่า โมเมนตัมจะเพิ่มประมาณ 2 เท่า จึงต้องเพิ่ม B ประมาณ 2 เท่า',
    ],
    lesson: 'ในเครื่องเร่งจริง เมื่อเร่งพลังงานขึ้น กระแสในแม่เหล็กทุกตัวต้องเพิ่มตามไปพร้อมกัน เพื่อให้ Bρ = 3.3356 p สอดคล้องกับวงโคจรเดิม',
    stages: [
      { E: 0.6, intro: 'ขั้นที่ 1 · 0.6 GeV: แม่เหล็กตั้งค่าไว้แล้ว กด ยิง ได้เลย' },
      { E: 1.2, intro: 'ขั้นที่ 2 · 1.2 GeV: พลังงานเพิ่มเป็น 2 เท่า ลำแสงเดิมจะเลี้ยวไม่พอ ปรับ B ใหม่' },
    ],
    magnetSize: { length: L, width: W },
    inventory: 0,
    preplaced: low.magnets.map((m) => ({ ...m, B: Math.round(m.B * 1000) / 1000, lockPos: true })),
    girders: [],
    obstacles: [
      { x: 1.5, z: -1.5, angle: 0, length: 1.0, width: 3.0 },
      { x: -5.0, z: -2.5, angle: 0, length: 1.5, width: 1.5 },
      { x: -4.1, z: -0.2, angle: 0, length: 1.0, width: 1.0 },
    ],
    start,
    target: { x: high.x, z: high.z, r: 0.4, heading: deg(90), headingTol: deg(6) },
    goalType: 'target',
    bounds: { minX: -10, maxX: 4, minZ: -6, maxZ: 5 },
    view: { x: -3, z: -0.5, zoom: 40 },
    predictDefault: false,
    solution: [{ magnets: low.magnets }, { magnets: high.magnets }],
  };
}

// ---------------------------------------------------------------- Level 4
function level4() {
  const E = 1.2, L = 2.0, W = 0.8, S = 2.0, N = 8;
  const pb = new PathBuilder(0, 0, 0, E).straight(S / 2);
  for (let i = 0; i < N; i++) {
    pb.bendSym(deg(360 / N), L, W);
    pb.straight(i === N - 1 ? S / 2 : S);
  }
  // Recentre the ring on the origin.
  const cx = pb.magnets.reduce((a, m) => a + m.x, 0) / N;
  const cz = pb.magnets.reduce((a, m) => a + m.z, 0) / N;
  const mags = pb.magnets.map((m) => ({ ...m, x: m.x - cx, z: m.z - cz }));
  const start = { x: -cx, z: -cz, heading: 0 };
  // Original measurement plane is the receiver. Gun nozzle is downstream on the field-free straight.
  const launch = { ...start, x: start.x + 0.8 };
  return {
    id: 4,
    title: 'ปิดวงโคจร',
    brief: 'วางแม่เหล็ก 8 ตัวลงบนฐาน (เส้นประบนพื้น) แต่ละตัวต้องเลี้ยว 45° รวมเป็น 360° แล้วอิเล็กตรอนต้องวนกลับเข้าจุดรับข้างแหล่งยิงในทิศเดิม',
    goal: 'ถึงจุดรับรอบแรก คลาดด้านข้างไม่เกิน 15 cm และมุมไม่เกิน 2°',
    hints: [
      'ลากแม่เหล็กไปใกล้ฐาน มันจะดูดเข้าตำแหน่งและมุมให้เอง',
      'แม่เหล็กยาว L = 2 m เลี้ยว 45° ต้องการ ρ = L / (2 sin 22.5°) ≈ 2.61 m',
      'ในแบบฝึกนี้ใช้ปุ่มคัดลอกค่า B ไปยังแม่เหล็กทุกตัวได้',
    ],
    lesson: 'ในวงกักเก็บ อิเล็กตรอนเคลื่อนที่วนซ้ำและปล่อยแสงซินโครตรอนออกตามแนวสัมผัสเมื่อเลี้ยวผ่านแม่เหล็ก (ดูโฟตอนสีเหลือง) แบบฝึกนี้รับลำที่จุดรับเมื่อกลับมาครั้งแรก จึงไม่ใช่การทดสอบเสถียรภาพหลายรอบของวงกักเก็บจริง',
    stages: [{ E }],
    magnetSize: { length: L, width: W },
    inventory: N,
    preplaced: [],
    girders: mags.map((m) => ({ x: m.x, z: m.z, angle: m.angle, length: L, width: W })),
    obstacles: [],
    start,
    launch,
    target: null,
    goalType: 'ring',
    ringTol: { posTol: 0.15, angTol: deg(2) },
    bounds: { minX: -9, maxX: 9, minZ: -9, maxZ: 9 },
    view: { x: 0, z: 0, zoom: 30 },
    predictDefault: false,
    solution: [{ magnets: mags }],
  };
}

export const LEVELS = [level1(), level2(), level3(), level4()];

/** Build the physics config for a level/stage from the current magnet list. */
export function simConfig(level, stageIdx, magnets) {
  const E = level.stages[stageIdx].E;
  const goal = level.goalType === 'ring'
    ? { type: 'ring', ...level.ringTol }
    : { type: 'target', ...level.target };
  return {
    E,
    start: level.start,
    ...(level.launch ? { launch: level.launch } : {}),
    magnets,
    obstacles: level.obstacles,
    bounds: level.bounds,
    goal,
    maxPath: level.goalType === 'ring' ? 400 : 120,
  };
}
