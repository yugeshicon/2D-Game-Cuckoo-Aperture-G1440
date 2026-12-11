/**
 * G1440: Cuckoo Aperture — Three-Level Definitions
 * Logical stage resolution: 960 x 540
 * All platform steps are <= 86px vertically (max jump height ~114px) for smooth reachability.
 */
(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 1,
      name: "The Apprentice's Loft",
      difficulty: 'Introductory',
      tag: '2 Aperture Nodes • No Cuckoo Weights',
      description:
        'Master iris-focusing shutter blades across carved attic rafters and capture sharp silhouettes before skylight fades.',
      lightDuration: 95,
      pendulumPeriod: 2.4,
      chimeWindow: 0.44,
      pressureBuildRate: 9.5,
      pressureCoolRate: 3.4,
      missPressurePenalty: 7,
      palette: {
        skyTop: '#2d2118',
        skyBottom: '#17110d',
        beamFill: '#4d3626',
        beamEdge: '#8a623f',
        skylightTint: 'rgba(255, 210, 128, 0.22)'
      },
      spawn: { x: 130, y: 454 },
      tutorialHints: [
        'Move with A/D or Arrows. Jump onto rafters with Space/W.',
        'Stand at a glowing Aperture Rig and hold E (or Click) until the iris ring turns Emerald-Gold, then release!',
        'Capture on the bottom Chime Beat to vent pressure and restore skylight.'
      ],
      platforms: [
        { x: 0, y: 492, w: 960, h: 48, solid: true },
        { x: 350, y: 410, w: 260, h: 18, oneWay: true },
        { x: 110, y: 326, w: 260, h: 18, oneWay: true },
        { x: 590, y: 326, w: 260, h: 18, oneWay: true },
        { x: 380, y: 246, w: 200, h: 18, oneWay: true }
      ],
      movingPlatforms: [],
      nodes: [
        {
          id: 'l1-n1',
          label: 'Owl Silhouette',
          silhouette: 'owl',
          x: 775,
          y: 492,
          targetAperture: 0.45,
          tolerance: 0.11,
          sweepSpeed: 0.46
        },
        {
          id: 'l1-n2',
          label: 'Clockwork Moth',
          silhouette: 'moth',
          x: 215,
          y: 326,
          targetAperture: 0.34,
          tolerance: 0.1,
          sweepSpeed: 0.5
        }
      ],
      bells: [{ id: 'l1-b1', x: 480, y: 175, ventAmount: 26 }],
      cuckooWeights: []
    },
    {
      id: 2,
      name: "The Synchronizer's Gallery",
      difficulty: 'Intermediate',
      tag: '4 Aperture Nodes • 3 Unsynchronized Weights',
      description:
        'Navigate a swaying pendulum gondola and evade dropping cuckoo weights while locking four apertures before redline.',
      lightDuration: 85,
      pendulumPeriod: 2.0,
      chimeWindow: 0.36,
      pressureBuildRate: 13.5,
      pressureCoolRate: 2.3,
      missPressurePenalty: 10,
      palette: {
        skyTop: '#261e22',
        skyBottom: '#130e10',
        beamFill: '#453028',
        beamEdge: '#9e6c45',
        skylightTint: 'rgba(243, 182, 112, 0.19)'
      },
      spawn: { x: 480, y: 454 },
      tutorialHints: [
        'Watch for chain rattles—unsynchronized Cuckoo Weights block routes and spike pressure if touched!',
        'Ride the swaying central Pendulum Gondola to cross between galleries quickly.'
      ],
      platforms: [
        { x: 0, y: 492, w: 960, h: 48, solid: true },
        { x: 60, y: 406, w: 210, h: 18, oneWay: true },
        { x: 690, y: 406, w: 210, h: 18, oneWay: true },
        { x: 365, y: 416, w: 230, h: 18, oneWay: true },
        { x: 240, y: 338, w: 120, h: 16, oneWay: true },
        { x: 600, y: 338, w: 120, h: 16, oneWay: true },
        { x: 80, y: 274, w: 240, h: 18, oneWay: true },
        { x: 640, y: 274, w: 240, h: 18, oneWay: true },
        { x: 375, y: 204, w: 210, h: 18, oneWay: true }
      ],
      movingPlatforms: [
        { id: 'l2-mp1', centerX: 480, y: 332, w: 136, h: 16, ampX: 108, period: 3.4, phase: 0 }
      ],
      nodes: [
        {
          id: 'l2-n1',
          label: 'Stag Crest',
          silhouette: 'stag',
          x: 130,
          y: 406,
          targetAperture: 0.52,
          tolerance: 0.085,
          sweepSpeed: 0.62
        },
        {
          id: 'l2-n2',
          label: 'Herald Cuckoo',
          silhouette: 'cuckoo',
          x: 165,
          y: 274,
          targetAperture: 0.3,
          tolerance: 0.085,
          sweepSpeed: 0.65
        },
        {
          id: 'l2-n3',
          label: 'Master Key',
          silhouette: 'key',
          x: 795,
          y: 274,
          targetAperture: 0.6,
          tolerance: 0.08,
          sweepSpeed: 0.68
        },
        {
          id: 'l2-n4',
          label: 'Escapement Gear',
          silhouette: 'gear',
          x: 830,
          y: 406,
          targetAperture: 0.26,
          tolerance: 0.08,
          sweepSpeed: 0.66
        }
      ],
      bells: [
        { id: 'l2-b1', x: 245, y: 206, ventAmount: 24 },
        { id: 'l2-b2', x: 715, y: 206, ventAmount: 24 }
      ],
      cuckooWeights: [
        {
          id: 'l2-w1',
          kind: 'drop',
          x: 300,
          topY: 118,
          bottomY: 438,
          w: 34,
          h: 48,
          period: 4.3,
          phase: 0.2
        },
        {
          id: 'l2-w2',
          kind: 'drop',
          x: 480,
          topY: 96,
          bottomY: 368,
          w: 36,
          h: 50,
          period: 3.7,
          phase: 1.8
        },
        {
          id: 'l2-w3',
          kind: 'drop',
          x: 660,
          topY: 118,
          bottomY: 438,
          w: 34,
          h: 48,
          period: 5.1,
          phase: 0.9
        }
      ]
    },
    {
      id: 3,
      name: 'The Grand Chime Belfry',
      difficulty: 'Advanced',
      tag: '5 Aperture Nodes • 4 Cross-Linked Weights',
      description:
        'Scale dual counter-swinging pendulum bridges to the belfry apex, outpace dimming twilight, and tame four erratic weights.',
      lightDuration: 80,
      pendulumPeriod: 1.75,
      chimeWindow: 0.32,
      pressureBuildRate: 16.5,
      pressureCoolRate: 1.6,
      missPressurePenalty: 13,
      palette: {
        skyTop: '#1f1b2c',
        skyBottom: '#100c14',
        beamFill: '#3e2d29',
        beamEdge: '#b07b4a',
        skylightTint: 'rgba(235, 175, 118, 0.16)'
      },
      spawn: { x: 140, y: 454 },
      tutorialHints: [
        'High-precision irises! Aim for Resonant Chimes and strike Chime Bells (Q) to keep the boiler below redline.',
        'Beware the lateral swinging cuckoo bob sweeping across the mid-belfry!'
      ],
      platforms: [
        { x: 0, y: 492, w: 960, h: 48, solid: true },
        { x: 65, y: 410, w: 200, h: 18, oneWay: true },
        { x: 695, y: 410, w: 200, h: 18, oneWay: true },
        { x: 385, y: 414, w: 190, h: 18, oneWay: true },
        { x: 60, y: 258, w: 200, h: 18, oneWay: true },
        { x: 700, y: 258, w: 200, h: 18, oneWay: true },
        { x: 385, y: 258, w: 190, h: 18, oneWay: true },
        { x: 185, y: 178, w: 190, h: 18, oneWay: true },
        { x: 585, y: 178, w: 190, h: 18, oneWay: true },
        { x: 395, y: 122, w: 170, h: 18, oneWay: true }
      ],
      movingPlatforms: [
        { id: 'l3-mp1', centerX: 300, y: 334, w: 126, h: 16, ampX: 68, period: 3.1, phase: 0 },
        { id: 'l3-mp2', centerX: 660, y: 334, w: 126, h: 16, ampX: 68, period: 3.1, phase: Math.PI }
      ],
      nodes: [
        {
          id: 'l3-n1',
          label: 'Belfry Crown',
          silhouette: 'crown',
          x: 480,
          y: 414,
          targetAperture: 0.48,
          tolerance: 0.072,
          sweepSpeed: 0.76
        },
        {
          id: 'l3-n2',
          label: 'Nocturne Owl',
          silhouette: 'owl',
          x: 135,
          y: 258,
          targetAperture: 0.24,
          tolerance: 0.07,
          sweepSpeed: 0.78
        },
        {
          id: 'l3-n3',
          label: 'Pendulum Harp',
          silhouette: 'harp',
          x: 825,
          y: 258,
          targetAperture: 0.62,
          tolerance: 0.07,
          sweepSpeed: 0.8
        },
        {
          id: 'l3-n4',
          label: 'Starlight Stag',
          silhouette: 'stag',
          x: 270,
          y: 178,
          targetAperture: 0.35,
          tolerance: 0.068,
          sweepSpeed: 0.82
        },
        {
          id: 'l3-n5',
          label: 'Grand Phoenix',
          silhouette: 'phoenix',
          x: 480,
          y: 122,
          targetAperture: 0.2,
          tolerance: 0.065,
          sweepSpeed: 0.85
        }
      ],
      bells: [
        { id: 'l3-b1', x: 118, y: 192, ventAmount: 24 },
        { id: 'l3-b2', x: 842, y: 192, ventAmount: 24 }
      ],
      cuckooWeights: [
        {
          id: 'l3-w1',
          kind: 'drop',
          x: 325,
          topY: 118,
          bottomY: 440,
          w: 34,
          h: 48,
          period: 3.4,
          phase: 0.3
        },
        {
          id: 'l3-w2',
          kind: 'drop',
          x: 635,
          topY: 118,
          bottomY: 440,
          w: 34,
          h: 48,
          period: 3.9,
          phase: 1.7
        },
        {
          id: 'l3-w3',
          kind: 'drop',
          x: 480,
          topY: 158,
          bottomY: 298,
          w: 34,
          h: 46,
          period: 4.4,
          phase: 2.2
        },
        {
          id: 'l3-w4',
          kind: 'swing',
          anchorX: 480,
          anchorY: 142,
          length: 168,
          maxAngle: 0.82,
          radius: 20,
          period: 3.2,
          phase: 0.6
        }
      ]
    }
  ];

  global.G1440Levels = {
    getAll() {
      return LEVELS;
    },
    getById(id) {
      return LEVELS.find((lvl) => lvl.id === id) || null;
    }
  };
})(window);
