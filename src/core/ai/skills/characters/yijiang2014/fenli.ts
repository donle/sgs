import { CharacterTriggerSkillTrigger, triggerInvoke } from 'core/ai/skills/characters/common/character_helpers';
import { PlayerPhase } from 'core/game/stage_processor';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class FenLiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { to?: number } | undefined;
    if (event?.to !== PlayerPhase.DropCardStage) {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }
}
