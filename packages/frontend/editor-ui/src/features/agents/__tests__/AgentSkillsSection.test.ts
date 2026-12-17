import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { computed, ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AGENT_SKILL_SUGGESTIONS_KEY } from '@/features/agents/components/agentBuilderInjectionKeys';
import AgentChipButton from '../components/AgentChipButton.vue';
import AgentSkillsSection from '../components/AgentSkillsSection.vue';

enableAutoUnmount(afterEach);

vi.mock('@n8n/i18n', () => ({
	useI18n: () => ({
		baseText: (key: string, options?: { interpolate?: Record<string, string> }) =>
			[key, ...Object.values(options?.interpolate ?? {})].join(' '),
	}),
}));

const workflowsInSkillsEnabled = ref(false);
vi.mock('@/app/stores/posthog.store', () => ({
	usePostHog: () => ({
		isVariantEnabled: (name: string, variant: string) =>
			workflowsInSkillsEnabled.value && name === '152_workflows_in_skills' && variant === 'variant',
	}),
}));

const skill = { name: 'Skill', description: 'A skill', instructions: 'Do it.' };

describe('AgentSkillsSection', () => {
	it('warns on the chips of skills that use an older version', () => {
		const wrapper = mount(AgentSkillsSection, {
			props: {
				skills: [
					{ id: 'outdated', skill: { ...skill, name: 'Outdated' } },
					{ id: 'current', skill: { ...skill, name: 'Current' } },
				],
				outdatedSkillIds: ['outdated'],
			},
		});

		const [outdated, current] = wrapper.findAllComponents(AgentChipButton);
		expect(outdated.props('warning')).toBe(true);
		expect(outdated.props('warningReasons')).toEqual(['agents.builder.skills.outdated.warning']);
		expect(outdated.find('[data-testid="agent-chip-warning-icon"]').exists()).toBe(true);
		expect(current.props('warning')).toBe(false);
		expect(current.find('[data-testid="agent-chip-warning-icon"]').exists()).toBe(false);
	});

	it('opens an outdated skill like any other skill', async () => {
		const wrapper = mount(AgentSkillsSection, {
			props: {
				skills: [
					{ id: 'outdated', skill: { ...skill, name: 'Outdated' } },
					{ id: 'current', skill: { ...skill, name: 'Current' } },
				],
				outdatedSkillIds: ['outdated'],
			},
		});
		const [outdated, current] = wrapper.findAllComponents(AgentChipButton);

		await outdated.trigger('click');
		await current.trigger('click');

		expect(wrapper.emitted('open-skill')).toEqual([['outdated'], ['current']]);
	});

	it('removes a skill from the x on its chip', async () => {
		const wrapper = mount(AgentSkillsSection, {
			props: {
				skills: [
					{ id: 'first', skill: { ...skill, name: 'First' } },
					{ id: 'second', skill: { ...skill, name: 'Second' } },
				],
			},
		});

		const removeButtons = wrapper.findAll('[data-testid="agent-capabilities-skill-row-remove"]');
		expect(removeButtons.map((button) => button.attributes('aria-label'))).toEqual([
			'agents.pillField.remove First',
			'agents.pillField.remove Second',
		]);
		await removeButtons[1].trigger('click');

		expect(wrapper.emitted('remove-skill')).toEqual([['second']]);
		expect(wrapper.emitted('open-skill')).toBeUndefined();
	});

	it('offers no x when the user cannot edit the agent', () => {
		const wrapper = mount(AgentSkillsSection, {
			props: { skills: [{ id: 'first', skill }], disabled: true },
		});

		expect(wrapper.find('[data-testid="agent-capabilities-skill-row"]').exists()).toBe(true);
		expect(wrapper.find('[data-testid="agent-capabilities-skill-row-remove"]').exists()).toBe(
			false,
		);
	});

	describe('workflows that are attached directly', () => {
		const weeklyOps = {
			...skill,
			name: 'Weekly ops',
			instructions: 'Run [Send report](n8n://workflow/wf-1) and [Notify](n8n://workflow/wf-2).',
		};
		const tools = [{ type: 'workflow' as const, workflow: 'Send report', workflowId: 'wf-1' }];

		const noDirectTools = {
			...skill,
			name: 'Other',
			instructions: 'Run [Notify](n8n://workflow/wf-2).',
		};

		function mountWithTools() {
			return mount(AgentSkillsSection, {
				props: {
					skills: [
						{ id: 'weekly-ops', skill: weeklyOps },
						{ id: 'other', skill: noDirectTools },
					],
					tools,
				},
				global: {
					stubs: {
						N8nTooltip: {
							props: ['disabled'],
							template:
								'<span><slot /><span v-if="!disabled" data-testid="stub-tooltip-content"><slot name="content" /></span></span>',
						},
					},
				},
			});
		}

		afterEach(() => {
			workflowsInSkillsEnabled.value = false;
		});

		it('notes on the skill that a workflow it mentions is already attached as a tool', () => {
			workflowsInSkillsEnabled.value = true;

			const wrapper = mountWithTools();

			const notes = wrapper
				.findAll('[data-testid="stub-tooltip-content"]')
				.map((note) => note.text())
				.filter((text) => text.startsWith('agents.builder.skills.workflowsAlreadyAttached'));
			expect(notes).toEqual(['agents.builder.skills.workflowsAlreadyAttached Send report']);
		});

		it('shows the note when the skill chip gets keyboard focus', async () => {
			workflowsInSkillsEnabled.value = true;
			const wrapper = mount(AgentSkillsSection, {
				props: { skills: [{ id: 'weekly-ops', skill: weeklyOps }], tools },
				attachTo: document.body,
			});

			const chip = wrapper.get<HTMLButtonElement>('[data-testid="agent-capabilities-skill-row"]');
			chip.element.focus();
			await flushPromises();

			const noteId = chip.attributes('aria-describedby');
			expect(noteId).toBeTruthy();
			expect(document.getElementById(noteId!)?.textContent).toBe(
				'agents.builder.skills.workflowsAlreadyAttached Send report',
			);
		});

		it('shows no note when the feature flag is off', () => {
			const wrapper = mountWithTools();

			expect(wrapper.text()).not.toContain('agents.builder.skills.workflowsAlreadyAttached');
		});
	});

	describe('suggestions in the empty row', () => {
		const attach = vi.fn();
		const mountWithSuggestions = (
			props: InstanceType<typeof AgentSkillsSection>['$props'],
			names = ['Refunds', 'Tone of voice'],
			moreCount = 0,
			moreAvailableCount = 0,
		) =>
			mount(AgentSkillsSection, {
				props,
				global: {
					provide: {
						[AGENT_SKILL_SUGGESTIONS_KEY as symbol]: {
							skills: computed(() => names.map((name) => ({ id: name.toLowerCase(), name }))),
							moreCount: computed(() => moreCount),
							moreAvailableCount: computed(() => moreAvailableCount),
							attach,
						},
					},
				},
			});
		const suggestions = (wrapper: ReturnType<typeof mountWithSuggestions>) =>
			wrapper.findAll('[data-testid="agent-skills-suggestion"]');

		it.each(['chipRow', 'subSection'] as const)(
			'names the skills the agent can add in the %s row',
			(rowVariant) => {
				const wrapper = mountWithSuggestions({ skills: [], rowVariant });

				expect(suggestions(wrapper).map((chip) => chip.text())).toEqual([
					'Refunds',
					'Tone of voice',
				]);
				expect(wrapper.text()).not.toContain('agents.builder.suggestions.moreAvailable');
			},
		);

		it('adds a skill from its suggestion', async () => {
			const wrapper = mountWithSuggestions({ skills: [] });

			await suggestions(wrapper)[1].trigger('click');

			expect(attach).toHaveBeenCalledWith('tone of voice');
			expect(wrapper.emitted('add-skill')).toBeUndefined();
		});

		it.each(['chipRow', 'subSection'] as const)(
			'counts the skills that the empty %s row does not name as plain text, after the suggestions',
			async (rowVariant) => {
				const wrapper = mountWithSuggestions({ skills: [], rowVariant }, ['Refunds'], 4);
				const add = wrapper.get('[data-testid="agent-capabilities-add-skill"]');

				expect(add.text()).not.toContain('moreAvailable');
				expect(wrapper.findAll('button').at(0)?.element).toBe(add.element);
				expect(wrapper.get('[data-testid="agent-capabilities-add-skill-hint"]').text()).toBe(
					'agents.builder.suggestions.moreAvailable 4',
				);
				await add.trigger('click');

				expect(wrapper.emitted('add-skill')).toHaveLength(1);
			},
		);

		it('shows no suggestions when the agent has a skill', () => {
			const wrapper = mountWithSuggestions({ skills: [{ id: 'first', skill }] });

			expect(suggestions(wrapper)).toHaveLength(0);
		});

		it('shows no suggestions to a user who cannot edit the agent', () => {
			const wrapper = mountWithSuggestions({ skills: [], disabled: true });

			expect(suggestions(wrapper)).toHaveLength(0);
		});

		it.each(['chipRow', 'subSection'] as const)(
			'counts the skills left to add in a %s row with skills',
			async (rowVariant) => {
				const wrapper = mountWithSuggestions(
					{ skills: [{ id: 'first', skill }], rowVariant },
					[],
					0,
					4,
				);
				const add = wrapper.get('[data-testid="agent-capabilities-add-skill"]');

				expect(add.text()).toBe('');
				expect(add.attributes('aria-label')).toBe('agents.builder.skills.add');
				expect(wrapper.get('[data-testid="agent-capabilities-add-skill-hint"]').text()).toBe(
					'agents.builder.suggestions.moreAvailable 4',
				);
				await add.trigger('click');

				expect(wrapper.emitted('add-skill')).toHaveLength(1);
			},
		);

		it('shows no count in an empty row that names every skill', () => {
			const wrapper = mountWithSuggestions({ skills: [] }, ['Refunds'], 0, 0);

			expect(wrapper.text()).not.toContain('agents.builder.suggestions.moreAvailable');
		});

		it('shows no suggestions when the host provides none', () => {
			const wrapper = mount(AgentSkillsSection, { props: { skills: [] } });

			expect(suggestions(wrapper)).toHaveLength(0);
		});
	});
});
