/* Duck Rocket — biblioteca de eletrônica: placas (Arduino, ESP32, Raspberry Pi, controladoras de drone) e módulos.
   Medidas em mm (placa: x = comprimento, y = largura, origem no canto). Tensões em V, correntes em mA.
   Capacidades dos pinos (caps): gnd 5v 3v3 vin dio pwm adc sda scl mosi miso sck ss tx rx in strap mout vid vbat */
(function (DR) {
  'use strict';
  const Bd = {};

  const range = (a, b, f) => { const o = []; for (let i = a; i <= b; i++) o.push(f(i)); return o; };
  const P = (id, caps, label) => ({ id, label: label || id, caps: caps.split(' ').filter(Boolean) });

  /* ---------- Arduino Uno / Nano / Mega (5 V) ---------- */
  const avrPins = (nano) => {
    const pwm = [3, 5, 6, 9, 10, 11];
    const pins = range(0, 13, (i) => {
      let c = 'dio' + (pwm.includes(i) ? ' pwm' : '');
      if (i === 0) c += ' rx'; if (i === 1) c += ' tx';
      if (i === 10) c += ' ss'; if (i === 11) c += ' mosi'; if (i === 12) c += ' miso'; if (i === 13) c += ' sck';
      return P('D' + i, c);
    });
    pins.push(...range(0, nano ? 7 : 5, (i) => P('A' + i, (i >= 6 ? 'adc in' : 'dio adc') + (i === 4 ? ' sda' : '') + (i === 5 ? ' scl' : ''))));
    pins.push(P('5V', '5v'), P('3V3', '3v3'), P('VIN', 'vin'), P('GND', 'gnd'), P('GND2', 'gnd', 'GND'), P('GND3', 'gnd', 'GND'));
    return pins;
  };
  const megaPins = () => {
    const pins = range(0, 53, (i) => {
      let c = 'dio' + ((i >= 2 && i <= 13) || (i >= 44 && i <= 46) ? ' pwm' : '');
      if (i === 0 || i === 19 || i === 17 || i === 15) c += ' rx';
      if (i === 1 || i === 18 || i === 16 || i === 14) c += ' tx';
      if (i === 20) c += ' sda'; if (i === 21) c += ' scl';
      if (i === 50) c += ' miso'; if (i === 51) c += ' mosi'; if (i === 52) c += ' sck'; if (i === 53) c += ' ss';
      return P('D' + i, c);
    });
    pins.push(...range(0, 15, (i) => P('A' + i, 'dio adc')));
    pins.push(P('5V', '5v'), P('3V3', '3v3'), P('VIN', 'vin'), P('GND', 'gnd'), P('GND2', 'gnd', 'GND'), P('GND3', 'gnd', 'GND'));
    return pins;
  };
  /* ---------- ESP32 DevKit V1 (30 pinos, 3,3 V) ---------- */
  const esp32Pins = () => {
    const io = [2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39];
    const adc = [2, 4, 12, 13, 14, 15, 25, 26, 27, 32, 33, 34, 35, 36, 39];
    const pins = io.map((g) => {
      const inOnly = g >= 34;
      let c = inOnly ? 'in' : 'dio pwm';
      if (adc.includes(g)) c += ' adc';
      if ([2, 12, 15].includes(g)) c += ' strap';
      if (g === 21) c += ' sda'; if (g === 22) c += ' scl';
      if (g === 18) c += ' sck'; if (g === 19) c += ' miso'; if (g === 23) c += ' mosi'; if (g === 5) c += ' ss';
      if (g === 16) c += ' rx'; if (g === 17) c += ' tx';
      return P('G' + g, c, g === 36 ? 'GPIO36 (VP)' : g === 39 ? 'GPIO39 (VN)' : 'GPIO' + g);
    });
    pins.push(P('3V3', '3v3'), P('VIN', '5v vin', 'VIN (5V)'), P('GND', 'gnd'), P('GND2', 'gnd', 'GND'));
    return pins;
  };
  /* ---------- Raspberry Pi Pico (RP2040, 3,3 V) ---------- */
  const picoPins = () => {
    const pins = [...range(0, 22, (i) => i), 26, 27, 28].map((g) => {
      let c = 'dio pwm';
      if (g >= 26) c += ' adc';
      if (g === 4) c += ' sda'; if (g === 5) c += ' scl';
      if (g === 16) c += ' miso'; if (g === 17) c += ' ss'; if (g === 18) c += ' sck'; if (g === 19) c += ' mosi';
      if (g === 0) c += ' tx'; if (g === 1) c += ' rx';
      return P('GP' + g, c);
    });
    pins.push(P('3V3', '3v3', '3V3(OUT)'), P('VBUS', '5v', 'VBUS (5V)'), P('VSYS', 'vin'), P('GND', 'gnd'), P('GND2', 'gnd', 'GND'));
    return pins;
  };
  /* ---------- Raspberry Pi (conector de 40 pinos, BCM, 3,3 V) ---------- */
  const piPins = () => {
    const pins = range(2, 27, (g) => {
      let c = 'dio' + ([12, 13, 18, 19].includes(g) ? ' pwm' : '');
      if (g === 2) c += ' sda'; if (g === 3) c += ' scl';
      if (g === 10) c += ' mosi'; if (g === 9) c += ' miso'; if (g === 11) c += ' sck'; if (g === 8) c += ' ss';
      if (g === 14) c += ' tx'; if (g === 15) c += ' rx';
      return P('GPIO' + g, c);
    });
    pins.push(P('5V', '5v vin', '5V'), P('3V3', '3v3'), P('GND', 'gnd'), P('GND2', 'gnd', 'GND'));
    return pins;
  };
  /* ---------- Controladora de voo (F4/F7, padrão Betaflight) ---------- */
  const fcPins = () => [
    P('M1', 'mout'), P('M2', 'mout'), P('M3', 'mout'), P('M4', 'mout'),
    P('RX1', 'rx'), P('TX1', 'tx'), P('RX2', 'rx'), P('TX2', 'tx'), P('TX3', 'tx'), P('RX3', 'rx'),
    P('SDA', 'sda'), P('SCL', 'scl'), P('CURR', 'adc'), P('LED', 'dio'), P('BZ-', 'dio', 'BUZ−'),
    P('CAM', 'vid', 'CAM (vídeo)'), P('VTX', 'vid', 'VTX (vídeo)'),
    P('VBAT', 'vbat'), P('5V', '5v'), P('9V', '9v', '9V'), P('3V3', '3v3'), P('GND', 'gnd'), P('GND2', 'gnd', 'GND'), P('GND3', 'gnd', 'GND')
  ];

  /* parts3d: [x, y, w, d, h, cor] (componentes sobre a placa); ports: aberturas na caixa */
  Bd.BOARDS = {
    uno: {
      name: 'Arduino Uno R3', fam: 'arduino', lang: 'arduino', logic: 5, tol5: true, L: 68.6, W: 53.3, t: 1.6, color: [0, 122, 140], mass: 25,
      holes: [[14, 2.5], [15.3, 50.7], [66.1, 7.6], [66.1, 35.5]], holeD: 3.2, screw: 'M3',
      rails: { '5v': 450, '3v3': 50 }, vin: [7, 12], pinMax: 20, pins: avrPins(false), remap: false, soft: true,
      parts3d: [[-6.2, 32, 16, 12, 11, [190, 190, 196]], [-1.8, 3.3, 14, 9, 11, [30, 30, 32]], [33, 12, 35, 7.6, 4, [25, 25, 28]], [18, 50, 50, 2.5, 8.5, [30, 30, 32]], [27, 1, 38, 2.5, 8.5, [30, 30, 32]]],
      ports: [{ side: 'x0', c: 38, w: 13, z: 0, h: 12 }, { side: 'x0', c: 7.8, w: 10, z: 0, h: 12 }]
    },
    nano: {
      name: 'Arduino Nano', fam: 'arduino', lang: 'arduino', logic: 5, tol5: true, L: 43.2, W: 18.5, t: 1.6, color: [0, 100, 150], mass: 7,
      holes: [[1.8, 1.8], [41.4, 1.8], [1.8, 16.7], [41.4, 16.7]], holeD: 1.8, screw: 'M1.6',
      rails: { '5v': 450, '3v3': 50 }, vin: [7, 12], pinMax: 20, pins: avrPins(true), remap: false, soft: true,
      parts3d: [[-1.5, 5.2, 9, 8, 4, [190, 190, 196]], [16, 6, 7, 7, 1.2, [25, 25, 28]], [3, 0.6, 37, 2.5, 2.5, [30, 30, 32]], [3, 15.4, 37, 2.5, 2.5, [30, 30, 32]]],
      ports: [{ side: 'x0', c: 9.2, w: 9, z: 0, h: 5 }]
    },
    mega: {
      name: 'Arduino Mega 2560', fam: 'arduino', lang: 'arduino', logic: 5, tol5: true, L: 101.6, W: 53.3, t: 1.6, color: [0, 122, 140], mass: 37,
      holes: [[14, 2.5], [15.3, 50.7], [66.1, 7.6], [66.1, 35.5], [90.2, 50.7], [96.5, 2.5]], holeD: 3.2, screw: 'M3',
      rails: { '5v': 450, '3v3': 50 }, vin: [7, 12], pinMax: 20, pins: megaPins(), remap: false, soft: false,
      parts3d: [[-6.2, 32, 16, 12, 11, [190, 190, 196]], [-1.8, 3.3, 14, 9, 11, [30, 30, 32]], [40, 20, 14, 14, 1.4, [25, 25, 28]], [18, 50, 78, 2.5, 8.5, [30, 30, 32]], [27, 1, 70, 2.5, 8.5, [30, 30, 32]], [93, 6, 5, 42, 8.5, [30, 30, 32]]],
      ports: [{ side: 'x0', c: 38, w: 13, z: 0, h: 12 }, { side: 'x0', c: 7.8, w: 10, z: 0, h: 12 }]
    },
    esp32: {
      name: 'ESP32 DevKit V1 (30 pinos)', fam: 'esp32', lang: 'arduino', logic: 3.3, tol5: false, L: 51.5, W: 28.3, t: 1.6, color: [20, 20, 24], mass: 9,
      holes: [], holeD: 0, screw: '',
      rails: { '5v': 450, '3v3': 500 }, vin: [5, 12], pinMax: 12, pins: esp32Pins(), remap: true, wifi: true,
      parts3d: [[33, 6.6, 18, 15.4, 3.2, [176, 180, 186]], [-1, 10, 6, 8, 3, [190, 190, 196]], [3, 0.4, 42, 2.5, 2.5, [30, 30, 32]], [3, 25.4, 42, 2.5, 2.5, [30, 30, 32]]],
      ports: [{ side: 'x0', c: 14.1, w: 9, z: 0, h: 5 }]
    },
    pico: {
      name: 'Raspberry Pi Pico', fam: 'pico', lang: 'micropython', logic: 3.3, tol5: false, L: 51, W: 21, t: 1, color: [20, 110, 60], mass: 3,
      holes: [[2, 4.8], [2, 16.2], [49, 4.8], [49, 16.2]], holeD: 2.1, screw: 'M2',
      rails: { '5v': 450, '3v3': 300 }, vin: [1.8, 5.5], pinMax: 12, pins: picoPins(), remap: true,
      parts3d: [[-1.3, 6.5, 6, 8, 3, [190, 190, 196]], [20, 7, 7, 7, 1, [25, 25, 28]], [8, 6, 6, 5, 1.2, [235, 235, 235]]],
      ports: [{ side: 'x0', c: 10.5, w: 9, z: 0, h: 4.5 }]
    },
    pi4: {
      name: 'Raspberry Pi 4 Model B', fam: 'pi', lang: 'python', logic: 3.3, tol5: false, L: 85, W: 56, t: 1.4, color: [20, 110, 60], mass: 46,
      holes: [[3.5, 3.5], [61.5, 3.5], [3.5, 52.5], [61.5, 52.5]], holeD: 2.7, screw: 'M2.5',
      rails: { '5v': 1000, '3v3': 300 }, vin: [4.75, 5.25], pinMax: 16, pins: piPins(), remap: false, linux: true,
      parts3d: [[7, 50, 51, 5, 8.5, [30, 30, 32]], [29, 16, 15, 15, 2.4, [176, 180, 186]], [65, 2, 21.5, 16, 13.5, [190, 190, 196]], [69, 22, 17.5, 13, 16, [190, 190, 196]], [69, 40, 17.5, 13, 16, [190, 190, 196]], [6.5, -1, 9, 7.5, 3.2, [190, 190, 196]], [21, -1, 7, 7.5, 3, [190, 190, 196]], [35, -1, 7, 7.5, 3, [190, 190, 196]]],
      ports: [{ side: 'x1', c: 10, w: 18, z: 0, h: 15 }, { side: 'x1', c: 29, w: 16, z: 0, h: 17 }, { side: 'x1', c: 47, w: 16, z: 0, h: 17 }, { side: 'y0', c: 11, w: 11, z: 0, h: 5 }, { side: 'y0', c: 31.5, w: 24, z: 0, h: 5 }, { side: 'y0', c: 53.5, w: 8, z: 0, h: 8 }]
    },
    pizero: {
      name: 'Raspberry Pi Zero 2 W', fam: 'pi', lang: 'python', logic: 3.3, tol5: false, L: 65, W: 30, t: 1.4, color: [20, 110, 60], mass: 11,
      holes: [[3.5, 3.5], [61.5, 3.5], [3.5, 26.5], [61.5, 26.5]], holeD: 2.7, screw: 'M2.5',
      rails: { '5v': 800, '3v3': 300 }, vin: [4.75, 5.25], pinMax: 16, pins: piPins(), remap: false, linux: true,
      parts3d: [[7, 24.5, 51, 5, 2.5, [30, 30, 32]], [25, 9, 14, 12, 1.4, [176, 180, 186]], [8, -1, 11, 7.5, 3.4, [190, 190, 196]], [37, -1, 8, 5.5, 2.6, [190, 190, 196]], [50, -1, 8, 5.5, 2.6, [190, 190, 196]]],
      ports: [{ side: 'y0', c: 12.4, w: 13, z: 0, h: 5 }, { side: 'y0', c: 41.4, w: 10, z: 0, h: 4 }, { side: 'y0', c: 54, w: 10, z: 0, h: 4 }]
    },
    fc: {
      name: 'Controladora de voo F4/F7 (30,5 × 30,5)', fam: 'fc', lang: 'betaflight', logic: 3.3, tol5: false, L: 36, W: 36, t: 1.6, color: [20, 20, 24], mass: 8,
      holes: [[2.75, 2.75], [33.25, 2.75], [2.75, 33.25], [33.25, 33.25]], holeD: 3.2, screw: 'M3', drone: true,
      rails: { '5v': 2000, '3v3': 200, '9v': 1500 }, vin: [7, 26], pinMax: 10, pins: fcPins(), remap: false,
      parts3d: [[12, 12, 12, 12, 1.2, [25, 25, 28]], [-1, 14, 6, 8, 3, [190, 190, 196]]],
      ports: [{ side: 'x0', c: 18, w: 9, z: 0, h: 5 }]
    }
  };

  /* ---------- módulos ----------
     pin role: vcc gnd sda scl mosi miso sck cs tx(saída do módulo) rx(entrada) pwm din(entrada digital do módulo) dout(saída digital do módulo)
               ana(saída analógica) bat+ (positivo de bateria) pwr(entrada de energia de bateria) esc(sinal de motor) vidout vidin */
  const M = (o) => Object.assign({ pins: [], v: [3.3, 5], mA: 5, size: [20, 15, 4], mass: 3, color: [30, 60, 140] }, o);
  Bd.MODULES = {
    bmp280: M({ name: 'Barômetro BMP280', grp: 'Sensores', i2c: 0x76, v: [1.8, 3.6], mA: 1, size: [15, 12, 3], mass: 1, color: [110, 40, 150],
      pins: [['VCC', 'vcc'], ['GND', 'gnd'], ['SCL', 'scl'], ['SDA', 'sda']], lib: 'Adafruit_BMP280', note: 'Altitude pela pressão do ar. Precisa de furinhos na baia.' }),
    mpu6050: M({ name: 'Acelerômetro/giroscópio MPU-6050', grp: 'Sensores', i2c: 0x68, v: [3, 5.5], mA: 4, size: [21, 16, 3], mass: 2, color: [30, 70, 170],
      pins: [['VCC', 'vcc'], ['GND', 'gnd'], ['SCL', 'scl'], ['SDA', 'sda']], lib: 'MPU6050' }),
    dht22: M({ name: 'Temperatura/umidade DHT22', grp: 'Sensores', v: [3.3, 6], mA: 2, size: [25, 15, 8], mass: 3, color: [235, 235, 235],
      pins: [['VCC', 'vcc'], ['DATA', 'dout'], ['GND', 'gnd']], lib: 'DHT' }),
    hcsr04: M({ name: 'Ultrassom HC-SR04', grp: 'Sensores', v: [4.5, 5.5], mA: 15, size: [45, 20, 15], mass: 9, color: [30, 70, 170],
      pins: [['VCC', 'vcc'], ['TRIG', 'din'], ['ECHO', 'dout'], ['GND', 'gnd']] }),
    pot: M({ name: 'Potenciômetro 10k', grp: 'Sensores', v: [1.8, 5.5], mA: 0.5, size: [17, 12, 10], mass: 3, color: [40, 40, 44],
      pins: [['+', 'vcc'], ['SINAL', 'ana'], ['−', 'gnd']] }),
    gps: M({ name: 'GPS NEO-6M / M10', grp: 'Comunicação', v: [3.3, 5], mA: 45, outV: 3.3, size: [25, 35, 8], mass: 12, color: [30, 70, 170],
      pins: [['VCC', 'vcc'], ['GND', 'gnd'], ['TX', 'tx'], ['RX', 'rx']], baud: 9600, lib: 'TinyGPSPlus' }),
    lora: M({ name: 'Rádio LoRa SX1278 (Ra-02)', grp: 'Comunicação', v: [3, 3.6], mA: 120, logicMax: 3.6, size: [17, 16, 3], mass: 2, color: [190, 190, 196],
      pins: [['3.3V', 'vcc'], ['GND', 'gnd'], ['SCK', 'sck'], ['MISO', 'miso'], ['MOSI', 'mosi'], ['NSS', 'cs'], ['RST', 'din'], ['DIO0', 'dout']], lib: 'LoRa', note: 'Só aceita 3,3 V. Nunca ligue sem antena.' }),
    sd: M({ name: 'Cartão microSD (SPI)', grp: 'Comunicação', v: [4.5, 5.5], mA: 80, outV: 3.3, size: [42, 24, 4], mass: 4, color: [30, 70, 170],
      pins: [['VCC', 'vcc'], ['GND', 'gnd'], ['MISO', 'miso'], ['MOSI', 'mosi'], ['SCK', 'sck'], ['CS', 'cs']], lib: 'SD', note: 'O módulo comum tem regulador: alimente com 5 V.' }),
    oled: M({ name: 'Tela OLED 0,96" SSD1306', grp: 'Saídas', i2c: 0x3c, v: [3.3, 5], mA: 20, size: [27, 27, 4], mass: 3, color: [20, 20, 24],
      pins: [['GND', 'gnd'], ['VCC', 'vcc'], ['SCL', 'scl'], ['SDA', 'sda']], lib: 'Adafruit_SSD1306' }),
    led: M({ name: 'LED + resistor 220 Ω', grp: 'Saídas', v: null, mA: 12, size: [5, 5, 8], mass: 0.5, color: [253, 101, 2],
      pins: [['+', 'din'], ['−', 'gnd']], drive: 12 }),
    buzzer: M({ name: 'Buzzer ativo', grp: 'Saídas', v: null, mA: 30, size: [12, 12, 9], mass: 2, color: [20, 20, 24],
      pins: [['+', 'din'], ['−', 'gnd']], drive: 30 }),
    servo: M({ name: 'Servo SG90', grp: 'Saídas', v: [4.8, 6], mA: 250, peak: 650, size: [23, 12, 29], mass: 9, color: [30, 90, 200],
      pins: [['GND (marrom)', 'gnd'], ['VCC (vermelho)', 'vcc'], ['SINAL (laranja)', 'pwm']], lib: 'Servo' }),
    relay: M({ name: 'Módulo relé 5 V', grp: 'Saídas', v: [4.5, 5.5], mA: 70, size: [26, 17, 19], mass: 12, color: [30, 70, 170],
      pins: [['VCC', 'vcc'], ['GND', 'gnd'], ['IN', 'din']] }),
    button: M({ name: 'Botão', grp: 'Entradas', v: null, mA: 0, size: [12, 12, 8], mass: 1, color: [40, 40, 44],
      pins: [['A', 'dout'], ['B', 'gnd']], pullup: true }),
    lipo1s: M({ name: 'Bateria LiPo 1S (3,7 V)', grp: 'Energia', bat: 3.7, cap: 500, v: null, mA: 0, size: [35, 20, 7], mass: 12, color: [60, 60, 66],
      pins: [['+', 'bat'], ['−', 'gnd']] }),
    lipo2s: M({ name: 'Bateria LiPo 2S (7,4 V)', grp: 'Energia', bat: 7.4, cap: 500, v: null, mA: 0, size: [50, 30, 12], mass: 28, color: [60, 60, 66],
      pins: [['+', 'bat'], ['−', 'gnd']] }),
    bat9v: M({ name: 'Bateria 9 V', grp: 'Energia', bat: 9, cap: 500, v: null, mA: 0, size: [48, 26, 17], mass: 45, color: [60, 60, 66],
      pins: [['+', 'bat'], ['−', 'gnd']] }),
    /* drone */
    lipo4s: M({ name: 'Bateria LiPo 4S (14,8 V)', grp: 'Drone', bat: 14.8, cap: 1500, v: null, mA: 0, size: [72, 35, 30], mass: 185, color: [60, 60, 66],
      pins: [['+', 'bat'], ['−', 'gnd']] }),
    esc4in1: M({ name: 'ESC 4 em 1', grp: 'Drone', v: [7, 26], mA: 0, size: [36, 36, 5], mass: 12, color: [20, 20, 24],
      pins: [['BAT+', 'pwr'], ['GND', 'gnd'], ['S1', 'esc'], ['S2', 'esc'], ['S3', 'esc'], ['S4', 'esc'], ['CURR', 'ana']] }),
    elrs: M({ name: 'Receptor ELRS', grp: 'Drone', v: [4.5, 5.5], mA: 60, outV: 3.3, size: [12, 10, 3], mass: 1, color: [20, 20, 24],
      pins: [['5V', 'vcc'], ['GND', 'gnd'], ['TX', 'tx'], ['RX', 'rx']] }),
    dronegps: M({ name: 'GPS M10 + bússola', grp: 'Drone', i2c: 0x0d, v: [4.5, 5.5], mA: 50, outV: 3.3, size: [20, 20, 7], mass: 8, color: [30, 30, 34],
      pins: [['5V', 'vcc'], ['GND', 'gnd'], ['TX', 'tx'], ['RX', 'rx'], ['SDA', 'sda'], ['SCL', 'scl']] }),
    vtx: M({ name: 'VTX analógico', grp: 'Drone', v: [7, 26], vRail: '9v', mA: 350, size: [20, 20, 5], mass: 4, color: [20, 20, 24],
      pins: [['VIN', 'vcc'], ['GND', 'gnd'], ['VIDEO', 'vidin'], ['SA', 'rx']] }),
    fpvcam: M({ name: 'Câmera FPV', grp: 'Drone', v: [4.5, 20], mA: 150, size: [19, 19, 20], mass: 6, color: [20, 20, 24],
      pins: [['5V', 'vcc'], ['GND', 'gnd'], ['VIDEO', 'vidout']] })
  };
  Bd.GROUPS = ['Sensores', 'Comunicação', 'Saídas', 'Entradas', 'Energia', 'Drone'];

  Bd.board = (id) => Bd.BOARDS[id] || Bd.BOARDS.uno;
  Bd.pin = (board, id) => Bd.board(board).pins.find((p) => p.id === id);
  Bd.mod = (type) => Bd.MODULES[type];

  /* documento de circuito */
  Bd.newCircuit = (board = 'uno') => ({ v: 1, board, parts: [], wires: [], name: 'Meu circuito' });
  Bd.normalize = (c) => {
    c = Object.assign(Bd.newCircuit(), c || {});
    if (!Bd.BOARDS[c.board]) c.board = 'uno';
    c.parts = (c.parts || []).filter((p) => Bd.MODULES[p.type]);
    const ids = new Set(c.parts.map((p) => p.id));
    c.wires = (c.wires || []).filter((w) => w && w.a && w.b && (w.a.p === 'board' || ids.has(w.a.p)) && (w.b.p === 'board' || ids.has(w.b.p)));
    return c;
  };

  DR.Boards = Bd;
})(globalThis.DR = globalThis.DR || {});
