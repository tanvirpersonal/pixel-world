// Hand-picked six-step ramps: [outline, deep shadow, shadow, base, light, highlight].
// Shadows drift toward blue/purple and highlights toward yellow, which is what
// keeps the art from looking like flat darken/lighten gradients.

const ramp = (text) => text.split(' ').map((hex) => [
  parseInt(hex.slice(0, 2), 16),
  parseInt(hex.slice(2, 4), 16),
  parseInt(hex.slice(4, 6), 16),
]);

export const RAMPS = {
  // bark
  barkOak: ramp('1c1218 35221f 4e3326 6b4a32 8a633d a98251'),
  barkBirch: ramp('2a2630 6a6470 a29ca5 cbc6c6 e8e4dc faf7ec'),
  barkBirchMark: ramp('141016 201a22 2e2730 453d45 5e555a 776d6c'),
  barkPine: ramp('1f1017 3a1e20 582e25 77432d 98603a bb824b'),
  barkPalm: ramp('241a1a 45311f 66492b 896539 ab874c ccaa69'),
  barkCherry: ramp('1e0f1a 371925 52262f 6f383e 8d5250 aa7466'),
  barkWillow: ramp('1b1619 322b29 4b4237 665a47 84765a a49675'),
  barkMaple: ramp('1d151b 34272a 4d3b35 685146 856b58 a48a72'),
  barkApple: ramp('1f1217 392221 553529 724f37 906d46 af8d5a'),

  // foliage
  oakSpring: ramp('1c3024 2a4c2e 427236 659638 92b83f cbda5c'),
  oakSummer: ramp('142320 1e3a2b 2d5a30 467a2f 6d9d35 a6c048'),
  oakGold: ramp('351a1c 5c2c20 8c4620 bb6a22 de942e f4c64c'),
  oakBrown: ramp('2f151a 4f2320 763622 9d5025 c2742d dfa244'),
  mapleSpring: ramp('1f2d20 36522b 567832 7e9e38 a9c048 dada6a'),
  mapleSummer: ramp('122520 193f30 25613a 37823f 5aa346 90c456'),
  mapleRed: ramp('300f1d 591523 8c1f24 bf3326 e2552d f78e3e'),
  mapleOrange: ramp('36151b 69271d a5421c d7661e f2902a fcc048'),
  birchSpring: ramp('22321f 3b5c2f 5e8639 87ac43 b3cc56 e2e67e'),
  birchSummer: ramp('1b2d25 2c4c35 48703b 6a9240 93b04e c3d26c'),
  birchGold: ramp('3b2419 704818 aa7618 daa61f f4ce36 fcee80'),
  cherryLeaf: ramp('14251f 1e3c2f 2d5839 427640 63964c 97b65e'),
  cherryPink: ramp('4c1f3c 8c3d68 c06089 e78cab f7b8cb ffe4ea'),
  cherryPale: ramp('55304c 986084 cc8cab eab4c8 f9d8e2 fff6f5'),
  cherryAutumn: ramp('361320 66202a a83a2c da5e30 f28a3a fcba5a'),
  appleSpring: ramp('1a2f24 28502f 3e7437 5c9a3c 87bc46 c2da60'),
  appleSummer: ramp('142621 20432d 316433 4a8436 70a43f a8c854'),
  appleAutumn: ramp('2a2418 4a4a1e 707022 98902a c0ac36 e6cc54'),
  blossomWhite: ramp('5c4059 93738f c2a8bd e6d5df f9eff2 ffffff'),
  willowSpring: ramp('22321f 3c5a2c 5e8236 8aa83c bcca4c eae476'),
  willowSummer: ramp('1a2c23 2d4a31 496c37 6c8e3d 99ae49 cbca68'),
  willowAutumn: ramp('33261a 5c4a1c 8a7020 b89a28 dcc03a f6e268'),
  pineSummer: ramp('0e1c23 14313a 1c4b43 2a6647 428148 70a056'),
  pineSpring: ramp('0f2023 163a39 215843 327748 50944a 86b458'),
  pineAutumn: ramp('121d21 1a3234 274b3c 3a6440 587e42 889e52'),
  pineWinter: ramp('101a26 172c3d 214349 305b55 457262 6a9078'),
  palmGreen: ramp('112520 19402f 246336 388539 5ea73d a4ca4a'),
  palmDusty: ramp('1c261f 30432c 4a6336 6a843c 90a246 c2c05e'),
  palmDry: ramp('301f1a 553820 7e5628 a87834 c89c48 e4c46c'),

  // details
  fruitRed: ramp('3b0c19 70141f aa2227 db3a2c f46a4a ffd2b2'),
  fruitGreen: ramp('27361a 4a6420 749024 a2ba30 cede4a f6fcac'),
  fruitCoconut: ramp('21140f 3d2616 5c3a1e 7c5428 9c7236 c09a52'),
  snow: ramp('4c5c7e 7c8eb2 a9bad7 d0dded eaf2fa ffffff'),
  grassSpring: ramp('203420 355a2a 4f7e30 72a236 9cc244 cce05e'),
  grassSummer: ramp('1a2c20 2a4a2a 40682e 5c8832 80a83a b0c850'),
  grassAutumn: ramp('33251a 58441e 826424 a8862e c8a83e e4ca5c'),
};
