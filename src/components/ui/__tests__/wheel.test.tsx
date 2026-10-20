import { renderWithProviders, screen } from '@/test-utils';

import { Wheel, type WheelDirection } from '../wheel';

const setup = (direction: WheelDirection, reduceMotion: boolean) =>
  renderWithProviders(
    <Wheel label="Weight" value="40" unit="kg" above="42.5" below="37.5" onUp={() => {}} onDown={() => {}} direction={direction} reduceMotion={reduceMotion} />,
  );

type Entering = () => { initialValues: { transform: { translateY: number }[] } };

/** The `entering` animation on the big value (the host Text carries the prop); undefined when nothing slides. */
const entering = (): Entering | undefined => screen.getByText('40').props.entering;

/** Which way the new value starts from: the worklet's own first frame. */
const startsAt = (enter: Entering | undefined) => {
  expect(typeof enter).toBe('function');
  return enter!().initialValues.transform[0].translateY;
};

describe('Wheel', () => {
  it('the new value slides in from above after a step up', async () => {
    await setup('up', false);
    expect(startsAt(entering())).toBeLessThan(0);
  });

  it('the new value slides in from below after a step down', async () => {
    await setup('down', false);
    expect(startsAt(entering())).toBeGreaterThan(0);
  });

  it('nothing slides when the value did not move', async () => {
    await setup(null, false);
    expect(entering()).toBeUndefined();
  });

  it('nothing slides when the phone asks for reduced motion', async () => {
    await setup('up', true);
    expect(entering()).toBeUndefined();
  });
});
