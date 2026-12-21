import {
  CharacterTriggerSkillTrigger,
  findOption,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class NiePanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    _room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const selectedOption =
      findOption(options, 'huoji') || findOption(options, 'kanpo') || findOption(options, 'bazhen') || options[0];
    return selectedOption ? ({ fromId: content.toId, selectedOption } as ClientEventFinder<T>) : undefined;
  }
}
