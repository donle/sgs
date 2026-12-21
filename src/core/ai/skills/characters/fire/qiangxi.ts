import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class QiangXiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai).sort((a, b) => a.Hp - b.Hp || handCount(a) - handCount(b));
    if (enemies.length === 0) {
      return undefined;
    }
    const weapons = ai.getPlayerCards().filter(cardId => {
      try {
        return skill.isAvailableCard(ai.Id, room, cardId, [], []);
      } catch {
        return false;
      }
    });
    if (weapons.length > 0) {
      return activeSkillUse(room, ai, skill, {
        targetMode: () => enemies,
        minTargets: 1,
        maxTargets: 1,
        minCardCount: 1,
        maxCards: 1,
      });
    }
    if (ai.Hp > 1) {
      return activeSkillUse(room, ai, skill, {
        targetMode: () => enemies,
        minTargets: 1,
        maxTargets: 1,
        ignoreCards: true,
      });
    }
    return undefined;
  }
}
