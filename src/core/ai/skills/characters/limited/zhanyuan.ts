import {
  CharacterTriggerSkillTrigger,
  getFriends,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import { CharacterGender } from 'core/characters/character';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ZhanYuanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const allowed = new Set(content.players);
    const friend = getFriends(room, chooser)
      .filter(player => allowed.has(player.Id) && player.Gender === CharacterGender.Male)
      .sort((a, b) => a.Hp - b.Hp)[0];
    const target = friend ? friend.Id : content.players.length > 0 ? content.players[0] : undefined;
    return { fromId: content.toId, selectedPlayers: target ? [target] : [] } as ClientEventFinder<T>;
  }
}
