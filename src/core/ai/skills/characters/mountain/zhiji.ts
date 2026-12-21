import { CharacterTriggerSkillTrigger, triggerInvoke } from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ZhiJiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(_room: Room, ai: Player, skill: TriggerSkill) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const ai = room.getPlayerById(content.toId);
    const recoverOption = options.find(option => String(option).includes('recover'));
    const drawOption = options.find(option => String(option).includes('draw'));
    const selectedOption = recoverOption && ai.Hp <= 2 ? recoverOption : drawOption || options[0];
    return {
      fromId: content.toId,
      selectedOption,
    } as ClientEventFinder<T>;
  }
}
