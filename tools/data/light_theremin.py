"""
Pico Project
"""
from machine import Pin, PWM, ADC, time_pulse_us
import time
import neopixel



"""
TEST SETTINGS
"""
USE_ULTRASONIC = False     #False = echo unplugged, use FAKE_DISTANCE instead of the sensor
FAKE_DISTANCE = 30         #pretend distance (cm) while testing
LED_TEST = True            #flash red, green, blue at startup to check the strip
LED_BRIGHTNESS = 1.0       #0.0-1.0. If only red shows, try 0.3 to see if it's a power problem
PLAY_THRESHOLD = 1500      #an ldr must drop this far below ITS OWN baseline before its buzzer plays
CAL_SAMPLES = 50           #readings averaged per ldr during calibration
BUZZER_TEST = True         #play a short scale on each buzzer pin at startup
TEST_VOLUME = 3000         #low volume for testing (0 = silent, 32768 = loudest)
TEST_PINS = (1, 2, 3, 18)  #pins the buzzer test tries: the 3 buzzers in this code + GP18



"""
SETUP
"""
#VARS
highest_freq = 2000 #in Hz
lowest_freq = 20 #in Hz
frequency_initial = 1000 #frequency of buzzers when starting (Hz)

baseline = [0, 0, 0] #each ldr's own calibrated brightness (left, mid, right)

#ULTRASONIC SENSOR
#NOTE: GP2 and GP3 are ALSO used by buzzer_mid and buzzer_right below.
#Move the ultrasonic (or those buzzers) to free pins before setting USE_ULTRASONIC = True.
if USE_ULTRASONIC:
    trig = Pin(2, Pin.OUT)
    echo = Pin(3, Pin.IN)

#LDR
ldr_left = ADC(28) # analog to digital converter
ldr_mid = ADC(27)
ldr_right = ADC(26)

#LED STRIP
strip = neopixel.NeoPixel(Pin(15), 8) #(pin, amount of leds)

#BUZZER TEST (runs before the buzzers are set up so it can't interfere with them)
def buzzer_test():
    print("BUZZER TEST - listen for which pin makes sound")
    for p in TEST_PINS:
        print("Playing a scale on GP" + str(p))
        b = PWM(Pin(p))
        for f in (262, 330, 392, 523):
            b.freq(f)
            b.duty_u16(TEST_VOLUME)
            time.sleep(.3)
        b.duty_u16(0)
        b.deinit()
        print("Steady ON on GP" + str(p) + " (only an ACTIVE buzzer beeps here)")
        pin = Pin(p, Pin.OUT)
        pin.value(1)
        time.sleep(.5)
        pin.value(0)
        time.sleep(.5)
    print("Buzzer test done.")
    print("    Scale heard on a pin     -> that pin has a working passive buzzer")
    print("    Only steady ON heard     -> active buzzer, can't change pitch")
    print("    Nothing on any pin       -> check buzzer + to the GP pin and - to GND")

if BUZZER_TEST:
    buzzer_test()

#BUZZER
buzzer_left = PWM(Pin(1)) # pulse width modulation
buzzer_mid = PWM(Pin(2))
buzzer_right = PWM(Pin(3))
#sets buzzers to 0% duty, determines volume. 0(0% duty) = silent, 32768(50% duty) = loudest
buzzer_left.duty_u16(0)
buzzer_mid.duty_u16(0)
buzzer_right.duty_u16(0)
#buzzers emit a given frequency (Hz)
buzzer_left.freq(frequency_initial)
buzzer_mid.freq(frequency_initial)
buzzer_right.freq(frequency_initial)

#METHODS
def get_ldr_readings():
    reading_left = ldr_left.read_u16()
    reading_mid = ldr_mid.read_u16()
    reading_right = ldr_right.read_u16()
    ldr_readings = [reading_left, reading_mid, reading_right]
    return ldr_readings

def light_to_freq(brightness, base): #change an ldr light value to a buzzer frequency (20-2000), relative to that ldr's own baseline. brighter = higher frequency
    if(brightness > base + PLAY_THRESHOLD):
        print("brightness is higher than calibrated brightness.")
    frequency = int((brightness/base)*1800 + 20)
    return max(lowest_freq, min(frequency, highest_freq))

def measure_distance(): #uses ultrasonic sensor to detect distance
    if not USE_ULTRASONIC:
        return FAKE_DISTANCE #testing: pretend the sensor always sees this distance

    measured_distance = 0

    # Send a 10 microsecond pulse on Trig
    trig.value(0)
    time.sleep_us(2)
    trig.value(1)
    time.sleep_us(10)
    trig.value(0)
    # Measure how long Echo stays HIGH (give up after 30 ms)
    echo_time = time_pulse_us(echo, 1, 30000)

    if echo_time < 0:
        print("No echo")
    else:
        measured_distance = echo_time * 0.0343 / 2
    return measured_distance

def set_strip(color): #sets every led on the strip to one color
    scaled = tuple(int(c * LED_BRIGHTNESS) for c in color)
    for i in range(0,8):
        strip[i] = scaled
    strip.write()



"""
=======================
PICO STARTS DOING STUFF
=======================
"""
#check the led strip: each color should show on all 8 leds
if LED_TEST:
    for name, color in (("RED", (255,0,0)), ("GREEN", (0,255,0)), ("BLUE", (0,0,255))):
        print("LED test:", name)
        set_strip(color)
        time.sleep(1)

    #white on ONE led at a time, moving down the strip
    print("LED test: single WHITE led moving down the strip")
    for i in range(0,8):
        for j in range(0,8):
            strip[j] = (0,0,0)
        strip[i] = (255,255,255)
        strip.write()
        time.sleep(.3)

    #white filling up the strip: 1 led, then 2, then 3... up to all 8
    print("LED test: WHITE filling up the strip")
    for count in range(1,9):
        for j in range(0,8):
            strip[j] = (255,255,255) if j < count else (0,0,0)
        strip.write()
        print("      ", count, "white leds on - still white?")
        time.sleep(1)

    #all 8 white, getting brighter
    print("LED test: all 8 WHITE, getting brighter")
    for percent in (10, 25, 50, 75, 100):
        level = int(255 * percent / 100)
        for j in range(0,8):
            strip[j] = (level,level,level)
        strip.write()
        print("      ", percent, "% brightness - still white?")
        time.sleep(1)
    print("LED test done. Note the LAST step that still looked white.")

#turn on led strip
print("LED strip: WHITE")
set_strip((255,255,255))
time.sleep(.5)
#calibrate light on ldrs: average many readings for EACH ldr separately
for n in range(CAL_SAMPLES):
    readings = get_ldr_readings()
    for i in range(3):
        baseline[i] += readings[i]
    time.sleep_ms(10)
for i in range(3):
    baseline[i] /= CAL_SAMPLES
print("Calibrated brightness (L, M, R):", [int(b) for b in baseline])

#Calibrate ultrasonic sensor distance
max_distance = measure_distance()
print("Max distance:", max_distance, "(fake)" if not USE_ULTRASONIC else "")

volume = 0 #starting volume so it exists even if the first reading is out of range

#MAIN LOOP
while True:
    #update light level
    ldr_readings = get_ldr_readings()

    #change buzzer frequency
    buzzer_left.freq(light_to_freq(ldr_readings[0], baseline[0]))
    buzzer_mid.freq(light_to_freq(ldr_readings[1], baseline[1]))
    buzzer_right.freq(light_to_freq(ldr_readings[2], baseline[2]))

    #update volume
    distance = measure_distance()
    if not USE_ULTRASONIC:
        volume = TEST_VOLUME #testing: fixed low volume
    elif(distance > max_distance):
        print("ultrasonic sensor detected an object outside calibrated distance")
    else:
        volume = int((distance/(max_distance+1))*32768) #sets volume (0-32768) depending on distance. close = quiet, far = loud

    #play notes
    if(ldr_readings[0] < baseline[0] - PLAY_THRESHOLD): #left buzzer
        buzzer_left.duty_u16(volume)
    else:
        buzzer_left.duty_u16(0)

    if(ldr_readings[1] < baseline[1] - PLAY_THRESHOLD): #middle buzzer
        buzzer_mid.duty_u16(volume)
    else:
        buzzer_mid.duty_u16(0)

    if(ldr_readings[2] < baseline[2] - PLAY_THRESHOLD): #right buzzer
        buzzer_right.duty_u16(volume)
    else:
        buzzer_right.duty_u16(0)

    #testing printout: L, M, R readings and current volume
    print(ldr_readings, "volume:", volume)

    time.sleep(.1)
