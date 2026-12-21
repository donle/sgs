import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getEnemies,
  getFriends,
  handCount,
  sortCardsAsc,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class DiMengSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const dropable = sortCardsAsc(
      room,
      ai.getPlayerCards().filter(cardId => room.canDropCard(ai.Id, cardId)),
    );
    if (dropable.length === 0) {
      return undefined;
    }
    const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
    const enemies = getEnemies(room, ai).sort((a, b) => handCount(b) - handCount(a));
    for (const friend of friends) {
      for (const enemy of enemies) {
        if (handCount(enemy) <= handCount(friend)) {
          continue;
        }
        const diff = handCount(enemy) - handCount(friend);
        if (diff > dropable.length) {
          continue;
        }
        const cards = dropable.slice(0, diff);
        try {
          if (
            skill.isAvailableTarget(ai.Id, room, friend.Id, [], []) &&
            skill.isAvailableTarget(ai.Id, room, enemy.Id, cards, [friend.Id]) &&
            skill.cardFilter(room, ai, cards, [friend.Id, enemy.Id]) &&
            skill.targetFilter(room, ai, [friend.Id, enemy.Id], cards)
          ) {
            return activeSkillUseFromParams(ai, skill, { cardIds: cards, toIds: [friend.Id, enemy.Id] });
          }
        } catch {
          // try next pair
        }
      }
    }
    return undefined;
  }
}
