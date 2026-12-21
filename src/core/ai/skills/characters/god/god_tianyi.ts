import {
  CharacterTriggerSkillTrigger,
  getFriends,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class GodTianYiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const allowed = new Set(content.players);
    const candidates = [chooser, ...getFriends(room, chooser)].filter(
      (player, index, array) => array.findIndex(p => p.Id === player.Id) === index && allowed.has(player.Id),
    );
    const selected =
      candidates.length > 0
        ? candidates[0]
        : content.players.length > 0
        ? room.getPlayerById(content.players[0])
        : undefined;
    return { fromId: content.toId, selectedPlayers: selected ? [selected.Id] : [] } as ClientEventFinder<T>;
  }
}
