import { CharacterTriggerSkillTrigger, triggerInvoke } from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class JiJunSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { fromId?: string; isFirstTarget?: boolean } | undefined;
    if (!event || event.fromId !== ai.Id || !event.isFirstTarget) {
      return undefined;
    }
    // 判定牌之后可转为“方”，为“方统”蓄爆，且判定本身无负面效果。
    return triggerInvoke(ai, skill);
  }
}
