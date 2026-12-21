import {
  CharacterTriggerSkillTrigger,
  getCardPointValue,
  getFriends,
  getHandCards,
  isCardRed,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class BingYiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const handCards = getHandCards(ai);
    if (handCards.length === 0) {
      return undefined;
    }
    const firstRed = isCardRed(handCards[0]);
    const sameColor = handCards.every(cardId => isCardRed(cardId) === firstRed);
    const samePoint = handCards.every(cardId => getCardPointValue(cardId) === getCardPointValue(handCards[0]));
    if (!sameColor && !samePoint) {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const ai = room.getPlayerById(content.toId);
    const required = content.requiredAmount as number | number[] | undefined;
    let min = 1;
    let max = 1;
    if (Array.isArray(required)) {
      min = required[0] ?? 0;
      max = required[1] ?? min;
    } else if (typeof required === 'number') {
      min = required;
      max = required;
    }
    const allowed = new Set(content.players);
    const selected = [ai, ...getFriends(room, ai)]
      .filter(player => allowed.has(player.Id))
      .map(player => player.Id)
      .filter((id, index, array) => array.indexOf(id) === index)
      .slice(0, max);
    if (selected.length < min) {
      for (const playerId of content.players) {
        if (selected.length >= min) {
          break;
        }
        if (!selected.includes(playerId)) {
          selected.push(playerId);
        }
      }
    }
    return { fromId: content.toId, selectedPlayers: selected } as ClientEventFinder<T>;
  }
}
