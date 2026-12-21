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

export class GodHuiShiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (ai.MaxHp >= 10) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, { targetMode: () => [ai], ignoreTargets: true, ignoreCards: true });
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const allowed = new Set(content.players);
    const candidate = [chooser, ...getFriends(room, chooser)]
      .filter((player, index, array) => array.findIndex(p => p.Id === player.Id) === index && allowed.has(player.Id))
      .sort((a, b) => handCount(a) - handCount(b))[0];
    const target = candidate ? candidate.Id : content.players.length > 0 ? content.players[0] : undefined;
    return { fromId: content.toId, selectedPlayers: target ? [target] : [] } as ClientEventFinder<T>;
  }
}
