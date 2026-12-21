import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class XueHenSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai).sort((a, b) => a.Hp - b.Hp || handCount(a) - handCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: Math.max(ai.LostHp, 1),
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
