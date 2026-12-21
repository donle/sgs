import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getEnemies,
  getFriends,
  getOthers,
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
    const others = getOthers(room, ai);
    const unique = (players: Player[]) =>
      players.filter((player, index, array) => array.findIndex(p => p.Id === player.Id) === index);
    const firstCandidates = unique([...friends, ...enemies, ...others]);
    const secondCandidates = unique([...enemies, ...friends, ...others]);
    for (const first of firstCandidates) {
      for (const second of secondCandidates) {
        if (first.Id === second.Id) {
          continue;
        }
        const diff = Math.abs(handCount(first) - handCount(second));
        if (diff <= 0 || diff > dropable.length) {
          continue;
        }
        const cards = dropable.slice(0, diff);
        try {
          if (
            skill.isAvailableTarget(ai.Id, room, first.Id, [], []) &&
            skill.isAvailableTarget(ai.Id, room, second.Id, cards, [first.Id]) &&
            skill.cardFilter(room, ai, cards, [first.Id, second.Id]) &&
            skill.targetFilter(room, ai, [first.Id, second.Id], cards)
          ) {
            return activeSkillUseFromParams(ai, skill, { cardIds: cards, toIds: [first.Id, second.Id] });
          }
        } catch {
          // try next pair
        }
      }
    }
    return undefined;
  }
}
