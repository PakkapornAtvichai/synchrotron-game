// Every text that belongs to a module or a level, as [Thai, English].
export const MODULES = {
  1: { name: ['สร้างวงแหวน', 'Build the ring'], text: ['ใช้แม่เหล็กดัดลำอิเล็กตรอนทีละโค้ง จนวนครบเป็นวงแหวน', 'Use magnets to bend the electron beam, curve by curve, into a ring.'] },
  2: { name: ['กำเนิดแสง', 'Making light'], text: ['เมื่ออิเล็กตรอนเลี้ยว มันปล่อยแสงพุ่งตรงออกไปข้างหน้า', 'When electrons turn, they send light straight ahead.'] },
  3: { name: ['ลำเลียงแสง', 'Guiding light'], text: ['ใช้กระจกและผลึกพาแสงไป และเลือกแสงที่ต้องการ', 'Mirrors and crystals carry the light and pick out what we need.'] },
  4: { name: ['ใช้แสงทดลอง', 'Using light'], text: ['ส่องแสงผ่านตัวอย่าง แล้วอ่านว่าข้างในมีอะไร', 'Shine it through a sample and read what is inside.'] },
};

export const LEVEL_TEXT = {
  1: {
    name: ['เลี้ยวเข้าเป้า', 'Turn to the target'],
    goal: ['ปรับแม่เหล็กตัวเดียวให้ลำเข้าเป้า', 'Set one magnet to hit the target'],
    learn: ['สนามแม่เหล็กทำให้อิเล็กตรอนเลี้ยว', 'A magnetic field makes electrons turn'],
    found: ['แม่เหล็กเปลี่ยนทิศของอิเล็กตรอน แต่ไม่เปลี่ยนความเร็ว', 'Magnets change an electron’s direction, not its speed.'],
    note: ['p เท่าเดิมทุกครั้ง เมื่อเพิ่ม B รัศมีจึงเล็กลง ลำเลยเลี้ยวมากขึ้น', 'p stays the same. Raise B and the radius shrinks, so the beam turns more.'],
    hints: [
      ['B แรงขึ้น วงโค้งจะแคบลง ลำจึงเลี้ยวมากขึ้น', 'More B means a tighter curve, so the beam turns more.'],
      ['เครื่องหมาย + กับ − ทำให้ลำเลี้ยวคนละทาง และแม่เหล็กจะพลิกด้วย', 'Plus and minus bend the beam opposite ways, and the magnet turns over.'],
      ['ถ้าครั้งหนึ่งเลยไปซ้าย อีกครั้งเลยไปขวา ค่าที่ใช่อยู่ระหว่างสองค่านั้น', 'One shot passed left and another right? The right value lies between those two.'],
    ],
  },
  2: {
    name: ['ออกแบบเส้นทาง', 'Plan the path'],
    goal: ['หลบผนัง แล้วเข้าเป้าในแนวตรง', 'Pass the walls and arrive straight'],
    learn: ['เลี้ยวสลับทิศเพื่อเลื่อนแนวลำ (dogleg)', 'Two opposite turns shift the beam sideways (a dogleg)'],
    found: ['เลี้ยวซ้ายแล้วเลี้ยวขวาเท่ากัน ลำจะกลับมาตรง แต่เลื่อนไปด้านข้าง', 'Turn left, then right by the same amount: the beam runs straight again, just shifted.'],
    note: ['เมื่อแม่เหล็กสองตัวแรงเท่ากันแต่คนละเครื่องหมาย มุมเลี้ยวจะหักล้างกันพอดี', 'When two magnets have equal strength and opposite signs, their turns cancel out.'],
    hints: [
      ['ตัวแรกพาลำเลี้ยวซ้ายหลบผนัง ตัวที่สองพากลับมาให้ตรง', 'Let the first magnet turn left past the wall and the second straighten the beam.'],
      ['ลำจะตรงเมื่อเลี้ยวขวากลับเท่ากับที่เลี้ยวซ้ายไป', 'The beam runs straight when it turns right as much as it turned left.'],
      ['ถ้าลำตรงแล้วแต่สูงหรือต่ำไป ให้ขยับระยะห่างระหว่างแม่เหล็ก', 'Straight but off to one side? Change the distance between the magnets.'],
    ],
  },
  3: {
    name: ['เพิ่มพลังงาน', 'More energy'],
    goal: ['พลังงานเพิ่มเป็นสองเท่า พาลำไปถึงเป้าให้ได้', 'Energy doubles. Keep the beam on target'],
    stages: [
      { name: ['ยิงของเดิมดูก่อน', 'Fire it as it is'], goal: ['ตั้งไว้ให้แล้ว กดยิงดูลำ 0.6 GeV เข้าเป้า', 'It is all set. Fire the 0.6 GeV beam'] },
      { name: ['เพิ่มพลังงาน', 'More energy'], goal: ['พลังงานเป็นสองเท่า พาลำเข้าเป้าให้ได้', 'Energy doubles. Keep the beam on target'] },
    ],
    learn: ['ลำพลังงานสูงเลี้ยวยากกว่า ต้องใช้ B มากขึ้น', 'Higher energy is harder to bend, so B must rise'],
    found: ['เมื่อพลังงานเพิ่มเป็นสองเท่า ต้องเพิ่ม B ราวสองเท่า ลำจึงโค้งเท่าเดิม', 'When the energy doubles, B must roughly double to keep the same curve.'],
    note: ['ρ เท่าเดิมได้ ก็ต่อเมื่อ p กับ B เพิ่มขึ้นในสัดส่วนเดียวกัน', 'ρ stays the same only when p and B grow by the same factor.'],
    hints: [
      ['ลำพลังงานสูงเลี้ยวยากกว่า ต้องเพิ่ม B ทั้งสองตัว', 'A higher-energy beam is harder to bend. Raise B on both magnets.'],
      ['ดูสูตร ρ = 3.3356 p / |B| ถ้า p เพิ่มสองเท่า B ต้องเพิ่มเท่าไร ρ ถึงจะเท่าเดิม', 'Look at ρ = 3.3356 p / |B|. If p doubles, what must B do to keep ρ?'],
      ['พลังงานเป็นสองเท่า B ก็ต้องราวสองเท่า จาก 0.79 เป็นราว 1.57 T', 'Twice the energy needs about twice the B: from 0.79 to about 1.57 T.'],
    ],
  },
  4: {
    name: ['ปิดวงโคจร', 'Close the orbit'],
    goal: ['วางแม่เหล็ก 8 ตัวให้ลำวนกลับมาที่เดิม', 'Place 8 magnets so the beam comes back around'],
    learn: ['เลี้ยว 45° แปดครั้ง ครบ 360° พอดี', 'Eight 45° turns make a full 360°'],
    found: ['แม่เหล็กแปดตัว ตัวละ 45° พาลำวนครบวงและกลับมาทิศเดิม', 'Eight magnets of 45° each bring the beam all the way round.'],
    note: ['เลี้ยวรวมต้องครบ 360° ง่ายที่สุดคือตั้งทุกตัวให้เท่ากัน วงแหวนจริงก็มักจ่ายไฟแม่เหล็กชุดนี้จากแหล่งเดียวกัน', 'The turns must add up to 360°. The easiest way is to set every magnet the same; real rings often power such a set of magnets from one supply.'],
    hints: [
      ['ง่ายที่สุดคือเปิดปุ่ม "ปรับพร้อมกัน" ไว้ ให้ทั้ง 8 ตัวแรงเท่ากัน', 'The easiest way is to keep "Set together" on, so all 8 magnets match.'],
      ['แม่เหล็กแต่ละตัวต้องเลี้ยวลำ 45° ดูว่ารวมแล้วเลี้ยวไปกี่องศาหลังยิง', 'Each magnet must turn the beam 45°. Check the total turn after each shot.'],
      ['แม่เหล็กยาว 2 m เลี้ยว 45° ได้เมื่อ ρ ใกล้ 2.6 m ลองราว 1.55 T', 'A 2 m magnet turns 45° when ρ is about 2.6 m. Try about 1.55 T.'],
    ],
  },
  5: {
    name: ['ด่านใหม่', 'New level'],
    goal: ['ช่องนี้เว้นไว้ให้ด่าน 5–8', 'This slot is kept for levels 5–8'],
    learn: ['ยังไม่ได้ออกแบบ', 'Not designed yet'],
  },
};

// The teaching sentences: few words, one thing to do. {way} is up or down.
export const COACH = {
  look: ['กดยิงดูเลย', 'Press Fire'],
  aim: ['ลากปุ่มนี้ขึ้น ให้เส้นไปหาเป้า', 'Drag this up until the line meets the target'],
  over: ['เลยไปนิด ลาก{way}หน่อย', 'A bit too far. Drag {way}'],
  go: ['เส้นเขียวแล้ว กดยิง!', 'The line is green. Fire!'],
  place: ['ลากแม่เหล็กไปวางในกรอบ', 'Drag a magnet into the frame'],
  onto: ['ลากแม่เหล็กเข้ากรอบ', 'Drag the magnet into the frame'],
  pick: ['แตะแม่เหล็กตัวนี้', 'Tap this magnet'],
  back: ['ลากปุ่มนี้{way} ให้เส้นเป็นสีเขียว', 'Drag this {way} until the line turns green'],
  ready: ['ตั้งไว้ให้แล้ว กดยิงเลย', 'All set. Just fire'],
  raise: ['ลำแรงขึ้น ลากขึ้นเพิ่มแรงแม่เหล็ก', 'A stronger beam needs a stronger magnet. Drag up'],
  stands: ['กด + ให้ครบวง เหลืออีก {left}', 'Press every +. {left} to go'],
  together: ['ลากทีเดียว ปรับครบทั้ง 8 ตัว', 'One drag sets all 8'],
};

export const STORY = [
  { title: ['ของเล็กเกินตาเห็น', 'Too small to see'], text: ['ข้างในใบไม้ ยา หรือชิป มีรายละเอียดเล็กมาก แสงธรรมดาส่องไม่เห็น', 'Leaves, medicines and chips hide details that ordinary light cannot show.'] },
  { title: ['แสงจากทางโค้ง', 'Light from a curve'], text: ['แต่เมื่ออิเล็กตรอนวิ่งเร็วมากแล้วเลี้ยวโค้ง มันจะปล่อยแสงที่สว่างพอออกมา', 'But when very fast electrons turn a corner, they give off light that is bright enough.'] },
  { title: ['มาสร้างวงแหวนกัน', 'Let us build the ring'], text: ['เราต้องใช้แม่เหล็กพาลำอิเล็กตรอนเลี้ยวจนครบวง เธอช่วยเราได้ไหม', 'We need magnets to steer the beam all the way round. Will you help?'] },
];
