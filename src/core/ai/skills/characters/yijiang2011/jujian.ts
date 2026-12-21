import {
  CharacterTriggerSkillTrigger,
  getFriends,
  getHandCards,
  handCount,
  isWounded,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class JuJianSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill) {
    const handCards = getHandCards(ai);
    const score = (player: Player) =>
      (isWounded(player) ? 100 + (player.MaxHp - player.Hp) * 5 : 0) +
      (!player.isFaceUp() || player.ChainLocked ? 60 : 0) +
      (handCount(player) === 0 ? 40 : handCount(player) <= 2 ? 20 : 0);
    const friends = getFriends(room, ai).sort((a, b) => score(b) - score(a) || handCount(a) - handCount(b));
    if (friends.length === 0) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => handCards.includes(cardId),
    });
  }
}
