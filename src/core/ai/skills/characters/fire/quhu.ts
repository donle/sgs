import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getCardPointValue,
  getEnemies,
  getHandCards,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class QuHuSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    let maxPoint = 0;
    for (const cardId of getHandCards(ai)) {
      maxPoint = Math.max(maxPoint, getCardPointValue(cardId));
    }
    if (maxPoint < 8 || ai.Hp <= 1) {
      return undefined;
    }
    const targets = getEnemies(room, ai)
      .filter(player => player.Hp > ai.Hp && handCount(player) > 0)
      .sort((a, b) => handCount(a) - handCount(b) || b.Hp - a.Hp);
    return activeSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
