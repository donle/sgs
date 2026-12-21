import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  getHandCards,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class XueZhaoSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai)
      .filter(enemy => handCount(enemy) > 0)
      .sort((a, b) => a.Hp - b.Hp);
    if (enemies.length === 0) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: Math.min(ai.MaxHp, enemies.length),
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => getHandCards(ai).includes(cardId),
    });
  }
}
