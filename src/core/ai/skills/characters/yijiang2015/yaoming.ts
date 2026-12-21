import {
  CharacterTriggerSkillTrigger,
  handCount,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class YaoMingSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const ai = room.getPlayerById(content.toId);
    const aiHand = handCount(ai);
    const candidates = content.players.map(id => room.getPlayerById(id));
    let chosen: Player | undefined;
    const friendsWithLess = candidates
      .filter(player => handCount(player) < aiHand && isFriendly(room, ai, player))
      .sort((a, b) => handCount(a) - handCount(b));
    if (friendsWithLess.length > 0) {
      chosen = friendsWithLess[0];
    } else {
      const enemiesWithMore = candidates
        .filter(player => handCount(player) > aiHand && !isFriendly(room, ai, player))
        .sort((a, b) => handCount(b) - handCount(a));
      if (enemiesWithMore.length > 0) {
        chosen = enemiesWithMore[0];
      } else {
        const equalFriends = candidates
          .filter(
            player =>
              handCount(player) === aiHand && isFriendly(room, ai, player) && player.getPlayerCards().length > 0,
          )
          .sort((a, b) => (a.Id === ai.Id ? -1 : 0) - (b.Id === ai.Id ? -1 : 0));
        if (equalFriends.length > 0) {
          chosen = equalFriends[0];
        }
      }
    }
    return {
      fromId: content.toId,
      selectedPlayers: chosen ? [chosen.Id] : [],
    } as ClientEventFinder<T>;
  }
}
