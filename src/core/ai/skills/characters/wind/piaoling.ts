import {
  CharacterTriggerSkillTrigger,
  getFriends,
  handCount,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class PiaoLingSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const ai = room.getPlayerById(content.toId);
    const optionTwo = (content.options || []).find(option => String(option).includes('option-two'));
    if (optionTwo && getFriends(room, ai).length > 0) {
      return { fromId: content.toId, selectedOption: optionTwo } as ClientEventFinder<T>;
    }
    return undefined;
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const ai = room.getPlayerById(content.toId);
    const friend = getFriends(room, ai)
      .filter(player => content.players.includes(player.Id))
      .sort((a, b) => handCount(a) - handCount(b))[0];
    return {
      fromId: content.toId,
      selectedPlayers: [friend ? friend.Id : content.toId],
    } as ClientEventFinder<T>;
  }
}
