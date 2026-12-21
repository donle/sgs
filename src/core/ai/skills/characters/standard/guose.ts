import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  handCount,
  hasCardInJudgeArea,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class GuoSeSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai).sort((a, b) => {
      const aHasLeBu = hasCardInJudgeArea(a, 'lebusishu') ? 1 : 0;
      const bHasLeBu = hasCardInJudgeArea(b, 'lebusishu') ? 1 : 0;
      if (aHasLeBu !== bHasLeBu) {
        return aHasLeBu - bHasLeBu;
      }
      return handCount(b) - handCount(a);
    });
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
