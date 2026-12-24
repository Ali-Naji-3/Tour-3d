// Part notes for the workshop. `solo` keeps related pieces solid when a part is picked.
export const PARTS = [
  ['block', 'Cylinder block', 'Cast iron with a closed deck: the top of each bore is tied into the casting, so the cylinders cannot move around under boost. Seven main bearings carry the crank.'],
  ['crank', 'Crankshaft', 'Shared with the 2JZ-GE. 62 mm main journals, 52 mm crank pins, 86 mm stroke. The six throws sit in three pairs, 120° apart, which is what cancels the primary and secondary shake.'],
  ['pistons', 'Pistons and rods', 'The turbo piston has a recessed crown for 8.5:1 compression, cooled from below by oil jets. The rods are 142 mm centre to centre.'],
  ['pan', 'Oil pan', 'An aluminium upper pan stiffens the bottom of the block and a pressed-steel sump bolts underneath it.'],
  ['gasket', 'Head gasket', 'Seals six 86 mm bores against the head. Stopper-type steel gaskets are the usual swap when boost goes up.'],
  ['head', 'Cylinder head', 'Aluminium, cross-flow, with four valves per cylinder and the spark plug in the centre of the chamber. Intake ports on one side, exhaust ports on the other.'],
  ['valves', 'Valves and buckets', 'Twenty-four valves, two in and two out per cylinder, set at a 45° included angle. Each one is opened directly by the cam through a bucket, with no rocker in between.'],
  ['cams', 'Camshafts', 'Two overhead cams turning at half crank speed. Factory clearance is 0.15 to 0.25 mm on the intake and 0.25 to 0.35 mm on the exhaust.'],
  ['timing', 'Timing belt', 'One toothed belt drives both cams from the crank snout, held tight by a hydraulic tensioner. The cam pulleys have twice the teeth of the crank pulley.'],
  ['timingCover', 'Front covers', 'Moulded covers that keep grit and oil off the timing belt.'],
  ['covers', 'Cam covers', 'One per camshaft, with a valley between them for the ignition.'],
  ['coils', 'Ignition', 'Six coils sit in the valley, one directly above each spark plug, so there is no distributor and there are no long plug leads.'],
  ['accessory', 'Accessory drive', 'One ribbed belt runs the alternator, power steering pump, water pump and air-conditioning compressor from the crank damper. The damper is rubber-bonded and worth replacing with age.'],
  ['intake', 'Intake manifold', 'Air enters through the throttle body at the front, fills the surge tank and drops through six runners into the head.'],
  ['fuel', 'Fuel rail', 'Sequential port injection, one injector per cylinder: 440 cc/min in Japan, 550 cc/min for export.'],
  ['manifold', 'Exhaust manifold', 'Collects all six ports and feeds both turbines. At low rpm nearly all of that gas is sent to turbo 1.'],
  ['turbo1', 'Turbo 1', 'The one that is always working. It takes the whole exhaust flow at low rpm so it can build boost early.'],
  ['turbo2', 'Turbo 2', 'Brought up to speed by a small bleed of exhaust, then switched fully in at about 4,000 rpm.'],
  ['pipes', 'Charge pipes and downpipe', 'Compressed air runs forward to the intercooler. Spent exhaust leaves both turbines through one outlet and heads for the back of the car.'],
];

export const SPECS = [
  ['Layout', 'Inline six, longitudinal'],
  ['Displacement', '2,997 cc'],
  ['Bore × stroke', '86.0 × 86.0 mm'],
  ['Compression', '8.5:1'],
  ['Block', 'Cast iron, closed deck'],
  ['Head', 'Aluminium, DOHC, 24 valves'],
  ['Cam drive', 'Toothed belt'],
  ['Firing order', '1-5-3-6-2-4'],
  ['Main journals', '62 mm, seven bearings'],
  ['Crank pins', '52 mm'],
  ['Rod length', '142 mm'],
  ['Induction', 'Two turbos, sequential, air-to-air intercooler'],
  ['Turbos', 'CT20 (Japan), CT12B (export)'],
  ['Turbine wheels', 'Ceramic (Japan), steel (export)'],
  ['Injectors', '440 cc/min (Japan), 550 cc/min (export)'],
  ['Ignition', 'Six coils, one above each plug'],
  ['Fuel', 'Sequential port injection'],
  ['Valve clearance', '0.15–0.25 mm in, 0.25–0.35 mm out'],
];

export const TORQUE = [
  ['Cylinder head bolts', 34, 2],
  ['Main bearing caps', 44, 1],
  ['Connecting rod caps', 29, 1],
];

export const VARIANTS = [
  { name: '2JZ-GTE', tag: 'Twin turbo', hp: 'about 276 hp in Japan, 320 hp export', ratio: '8.5:1', cars: 'Supra (A80), Aristo', note: 'Recessed pistons, oil jets, and a turbo-specific head and manifolds.' },
  { name: '2JZ-GE', tag: 'Naturally aspirated', hp: 'about 220 hp', ratio: '10.0:1, later about 10.5:1', cars: 'Supra (A80), Aristo and Lexus GS 300, Soarer and SC 300, Lexus IS 300', note: 'The same crankshaft and basic block as the turbo engine, with higher compression.' },
  { name: '2JZ-FSE', tag: 'Direct injection', hp: 'about 217 hp', ratio: '11.3:1', cars: 'Crown, Progrès, Brevis', note: 'Arrived around 2000 and chased economy. Not a good base for a turbo build.' },
];

export const YEARS = [
  ['1991', 'First turbo engine', 'The 2JZ-GTE appears in the Toyota Aristo in October.'],
  ['1993', 'Into the Supra', 'The A80 Supra goes on sale and carries the engine worldwide.'],
  ['1997', 'VVT-i', 'Variable intake timing reaches the turbo engine. Peak torque rises to 451 N·m in Japan.'],
  ['1998', 'Last US turbo Supra', 'The final model year of the Supra Turbo in the United States.'],
  ['2002', 'Supra ends', 'A80 production stops in Japan.'],
  ['2005', 'Last IS 300', 'The naturally aspirated engine leaves the Lexus IS range.'],
];

export const POWER = [
  ['Stock, Japan', 276, 'Advertised figure under the industry agreement'],
  ['Stock, export', 320, 'Steel turbines, bigger injectors'],
  ['Factory hardware, still relaxed', 450, 'Measured at the wheels'],
  ['Around the limit of the stock bottom end', 800, 'What many tuners quote, with good fuel and tuning'],
  ['Forged rods and pistons', 1000, 'Four figures and beyond needs a full forged rotating assembly'],
];

export const WATCH = [
  ['Crank damper', 'The rubber in the factory pulley ages and the outer ring can come apart. Do not fit a solid lightweight pulley: one documented build cracked its oil pump gear from the vibration.'],
  ['Oil pump seal', 'The front seal can be pushed out, and the leak lands on the timing belt. Builders fit screws or a plate to hold it in.'],
  ['Ceramic turbines', 'The Japanese CT20 wheels can break up when boost is raised. The steel CT12B copes better.'],
  ['Tensioner bracket', 'The timing belt tensioner mount is a known weak casting. Check it at every belt change.'],
  ['Turbo 2', 'If one of the pair fails it is usually the second, often at the shaft. Listen for noise and check for play.'],
];

export const SOURCES = [
  ['Toyota JZ engine, Wikipedia', 'https://en.wikipedia.org/wiki/Toyota_JZ_engine'],
  ['Everything about the 2JZ-GTE, HP Academy', 'https://www.hpacademy.com/technical-articles/everything-about-2jz-gte/'],
  ['1997 Supra torque sheet, 2jz.se', 'https://www.2jz.se/application/files/7314/3781/4815/Torque_Specs1.pdf'],
  ['2JZ-GTE part 2, MotoIQ', 'https://motoiq.com/extreme-engine-tech-2jz-gte-part-2-more-lubrication-good-vibrations'],
  ['Sequential system explained, Supramania', 'https://www.supramania.com/threads/the-2jzgte-sequential-system-explained.56037'],
  ['2JZ years and specs, CarWhere', 'https://www.carwhere.com/toyota/engines/2jz-ge-gte'],
  ['US and JDM differences, AutoTrimDB', 'https://autotrimdb.com/engines/toyota/2jz/'],
];
