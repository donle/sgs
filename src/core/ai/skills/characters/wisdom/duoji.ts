import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  equipCount,
  getEnemies,
  getFriends,
  getHandCards,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class DuoJiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai)
      .filter(enemy => equipCount(enemy) > 0)
      .sort((a, b) => equipCount(b) - equipCount(a));
    const friends = getFriends(room, ai)
      .filter(friend => equipCount(friend) > 0)
      .sort((a, b) => equipCount(b) - equipCount(a));
    const candidates = [...enemies, ...friends];
    return activeSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => getHandCards(ai).includes(cardId),
    });
  }
}
