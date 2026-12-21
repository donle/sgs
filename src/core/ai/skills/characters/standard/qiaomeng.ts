import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class QiaoMengSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { toId?: string } | undefined;
    if (event?.toId && !isFriendly(room, ai, event.toId)) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }
}
