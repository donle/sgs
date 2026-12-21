import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getFriends,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class JianYanSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    return activeSkillUse(room, ai, skill, {
      ignoreCards: true,
      ignoreTargets: true,
    });
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const preferred =
      ['basic card', 'trick card', 'equip card', 'jianyan:red', 'jianyan:black'].find(option =>
        options.includes(option),
      ) || options[0];
    return { fromId: content.toId, selectedOption: preferred } as ClientEventFinder<T>;
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const allowed = new Set(content.players);
    const friends = [chooser, ...getFriends(room, chooser)]
      .filter((player, index, array) => array.findIndex(p => p.Id === player.Id) === index)
      .filter(player => allowed.has(player.Id))
      .sort((a, b) => (a.Id === chooser.Id ? -1 : 0) - (b.Id === chooser.Id ? -1 : 0) || handCount(a) - handCount(b));
    const selectedPlayers =
      friends.length > 0 ? [friends[0].Id] : content.players.length > 0 ? [content.players[0]] : [];
    return { fromId: content.toId, selectedPlayers } as ClientEventFinder<T>;
  }
}
