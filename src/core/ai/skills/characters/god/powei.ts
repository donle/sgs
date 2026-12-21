import {
  CharacterTriggerSkillTrigger,
  findOption,
  isEnemy,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class PoWeiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const chooser = room.getPlayerById(content.toId);
    let current = room.CurrentPhasePlayer || room.CurrentPlayer;
    try {
      current = current || chooser;
    } catch {
      current = chooser;
    }
    const enemyCurrent = current && isEnemy(room, chooser, current);
    const prey = findOption(options, 'prey');
    const drop = findOption(options, 'drop');
    const cancel = findOption(options, 'cancel');
    const selectedOption = enemyCurrent ? prey || drop || cancel : cancel || drop || options[0];
    return selectedOption ? ({ fromId: content.toId, selectedOption } as ClientEventFinder<T>) : undefined;
  }
}
