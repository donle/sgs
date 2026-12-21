import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getEnemies,
  getFriends,
  getHandCards,
  handCount,
  sortCardsAsc,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class MingCeSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const cards = sortCardsAsc(
      room,
      getHandCards(ai).filter(cardId => {
        try {
          return skill.isAvailableCard(ai.Id, room, cardId, [], []);
        } catch {
          return false;
        }
      }),
    );
    if (cards.length === 0) {
      return undefined;
    }
    const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
    const enemies = getEnemies(room, ai).sort((a, b) => a.Hp - b.Hp || handCount(a) - handCount(b));
    for (const cardId of cards) {
      for (const first of friends) {
        for (const second of enemies) {
          if (first.Id === second.Id) {
            continue;
          }
          const ids = [first.Id, second.Id];
          try {
            if (
              skill.isAvailableTarget(ai.Id, room, first.Id, [cardId], []) &&
              skill.isAvailableTarget(ai.Id, room, second.Id, [cardId], [first.Id]) &&
              skill.cardFilter(room, ai, [cardId], ids) &&
              skill.targetFilter(room, ai, ids, [cardId])
            ) {
              return activeSkillUseFromParams(ai, skill, { cardIds: [cardId], toIds: ids });
            }
          } catch {
            // try next pair
          }
        }
      }
    }
    for (const cardId of cards) {
      for (const first of friends) {
        try {
          if (
            skill.isAvailableTarget(ai.Id, room, first.Id, [cardId], []) &&
            skill.cardFilter(room, ai, [cardId], [first.Id]) &&
            skill.targetFilter(room, ai, [first.Id], [cardId])
          ) {
            return activeSkillUseFromParams(ai, skill, { cardIds: [cardId], toIds: [first.Id] });
          }
        } catch {
          // try next target
        }
      }
    }
    return undefined;
  }
}
