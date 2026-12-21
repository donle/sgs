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

export class JiJieSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    return activeSkillUse(room, ai, skill, {
      ignoreCards: true,
      ignoreTargets: true,
    });
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const allowed = new Set(content.players);
    if (allowed.has(chooser.Id)) {
      return { fromId: content.toId, selectedPlayers: [chooser.Id] } as ClientEventFinder<T>;
    }
    const friend = getFriends(room, chooser)
      .filter(player => allowed.has(player.Id))
      .sort((a, b) => handCount(a) - handCount(b))[0];
    const selectedPlayers = friend ? [friend.Id] : content.players.length > 0 ? [content.players[0]] : [];
    return { fromId: content.toId, selectedPlayers } as ClientEventFinder<T>;
  }
}
