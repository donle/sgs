import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  equipCount,
  getEnemies,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class KuangFuSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const candidates = getEnemies(room, ai)
      .filter(player => equipCount(player) > 0)
      .sort((a, b) => handCount(a) - handCount(b));
    if (equipCount(ai) > 0) {
      candidates.push(ai);
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
