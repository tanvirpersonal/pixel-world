import { describe, expect, it } from 'vitest';
import { TreeAnimationController } from '../../src/systems/TreeAnimationController';
import { SEASONS, TREE_ANIMATION_TYPES } from '../../pixel-trees/src/index.js';

describe('TreeAnimationController', () => {
  it('cycles through all animation types with smooth blend transitions', () => {
    const ctrl = new TreeAnimationController();
    expect(ctrl.type).toBe('species');
    expect(ctrl.blend).toBe(1);

    const next = ctrl.cycleAnimationType();
    expect(next).toBe(TREE_ANIMATION_TYPES[1]);
    expect(ctrl.previousType).toBe('species');
    expect(ctrl.blend).toBe(0);

    for (let i = 0; i < 6; i++) ctrl.update(0.05);
    expect(ctrl.blend).toBeGreaterThan(0.4);
    expect(ctrl.blend).toBeLessThan(1);

    for (let i = 0; i < 8; i++) ctrl.update(0.05);
    expect(ctrl.blend).toBe(1);
    expect(ctrl.previousType).toBe(next);
  });

  it('cycles through all four seasons', () => {
    const ctrl = new TreeAnimationController();
    const seen = [ctrl.currentSeason];
    for (let i = 1; i < SEASONS.length; i++) seen.push(ctrl.cycleSeason());
    expect(new Set(seen).size).toBe(4);
  });

  it('applies and settles spring-damped brush wobbles', () => {
    const ctrl = new TreeAnimationController();
    expect(ctrl.brushTree('1,2', 1, 1.2)).toBe(true);
    expect(ctrl.brushTree('1,2', 1, 1.2)).toBe(false); // cooldown prevents jitter

    ctrl.update(0.05);
    const active = ctrl.getInteractions().get('1,2');
    expect(active).toBeDefined();
    expect(Math.abs(active?.shakeX ?? 0)).toBeGreaterThan(0);

    for (let i = 0; i < 60; i++) ctrl.update(0.05);
    expect(ctrl.getInteractions().has('1,2')).toBe(false);
  });

  it('animates a felled tree through shake, topple, fade, and cleanup', () => {
    const ctrl = new TreeAnimationController();
    ctrl.startFelling({ id: '9,9', x: 100, y: 100, species: 'oak', size: 'medium', seed: 42 }, 1);
    expect(ctrl.getFellingTrees()).toHaveLength(1);

    ctrl.update(0.05);
    const hit = ctrl.getInteractions().get('9,9');
    expect(hit).toBeDefined();
    expect(hit?.fallAngle).toBe(0);

    for (let i = 0; i < 6; i++) ctrl.update(0.05);
    const falling = ctrl.getInteractions().get('9,9');
    expect(falling?.fallAngle ?? 0).toBeGreaterThan(0);

    for (let i = 0; i < 10; i++) ctrl.update(0.05);
    expect(ctrl.getFellingTrees()).toHaveLength(0);
  });
});
