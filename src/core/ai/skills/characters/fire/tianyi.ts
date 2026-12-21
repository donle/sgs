import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getCardPointValue,
  getEnemies,
  getHandCards,
  handCount,
  hasCardName,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class TianYiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const handCards = getHandCards(ai);
    let maxPoint = 0;
    for (const cardId of handCards) {
      maxPoint = Math.max(maxPoint, getCardPointValue(cardId));
    }
    const hasSlash = hasCardName(handCards, 'slash');
    if (maxPoint < 8 || !hasSlash) {
      return undefined;
    }
    const targets = getEnemies(room, ai)
      .filter(player => handCount(player) > 0)
      .sort((a, b) => handCount(a) - handCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
