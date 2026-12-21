import { CharacterTriggerSkillTrigger, triggerInvoke } from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class JiuYuanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    if (options.length === 0) {
      return undefined;
    }
    const chooser = room.getPlayerById(content.toId);
    const yes = options.find(option => String(option) === 'yes');
    const no = options.find(option => String(option) === 'no');
    const selectedOption = chooser.Hp > 1 ? yes || options[0] : no || options[0];
    return { fromId: content.toId, selectedOption } as ClientEventFinder<T>;
  }
}
