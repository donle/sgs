import {
  CharacterTriggerSkillTrigger,
  findOption,
  getFriends,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ShanLiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const allowed = new Set(content.players);
    const candidate = [chooser, ...getFriends(room, chooser)].find(
      (player, index, array) => array.findIndex(p => p.Id === player.Id) === index && allowed.has(player.Id),
    );
    const target = candidate ? candidate.Id : content.players.length > 0 ? content.players[0] : undefined;
    return { fromId: content.toId, selectedPlayers: target ? [target] : [] } as ClientEventFinder<T>;
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    _room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const preference = ['hujia', 'jiuyuan', 'xingshuai', 'huangtian', 'zhiba', 'songwei', 'baonve'];
    const selectedOption = preference.map(name => findOption(options, name)).find(Boolean) || options[0];
    return selectedOption ? ({ fromId: content.toId, selectedOption } as ClientEventFinder<T>) : undefined;
  }
}
