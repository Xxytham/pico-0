"""
Jim Kuang 12/14/2026
Pico Project, controls 3 buzzers using 3 LDRs and an ultrasonic sensor
"""
from machine import Pin, PWM, ADC, time_pulse_us
import time
import neopixel


"""
SETUP
"""
#VARS
highest_freq = 4000 #in Hz
lowest_freq = 1000 #in Hz
frequency_initial = 1000 #frequency of buzzers when starting (Hz)

avg_room_brightness = 0 #avg brightness detected by ldrs

#ULTRASONIC SENSOR
trig = Pin(0, Pin.OUT)
echo = Pin(1, Pin.IN)

#LDR
ldr_left = ADC(28) # analog to digital converter
ldr_mid = ADC(27)
ldr_right = ADC(26)

#LED STRIP
strip = neopixel.NeoPixel(Pin(16), 8) #(pin, amount of leds)

#BUZZER
buzzer_left = PWM(Pin(2)) # pulse width modulation
buzzer_mid = PWM(Pin(5))
buzzer_right = PWM(Pin(7))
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

def light_to_freq(brightness): #change an ldr light value (0-65535) to a frequency value for buzzers (20-2000). brighter = higher frequency
    freq_range = highest_freq - lowest_freq
    if brightness > avg_room_brightness:
        frequency = highest_freq
    elif brightness < (avg_room_brightness - 10000):
        frequency = lowest_freq
    else:
        frequency = int((brightness/avg_room_brightness)*freq_range + 20)
    return frequency

def measure_distance(): #uses ultrasonic sensor to detect distance

    # Send a 10 microsecond pulse on Trig
    trig.value(0)
    time.sleep_us(2)
    trig.value(1)
    time.sleep_us(10)
    trig.value(0)
    # Measure how long Echo stays HIGH (give up after 30 ms)
    echo_time = time_pulse_us(echo, 1, 30000)
    
    print(echo_time)
    if echo_time < 0:
        print("No echo")
        measured_distance = 1
    else:
        measured_distance = echo_time * 0.0343 / 2 #in cm
    return measured_distance

    

"""
=======================
PICO STARTS DOING STUFF
=======================
"""
#calibrate light on ldrs
ldr_readings = get_ldr_readings()
for reading in ldr_readings:
    avg_room_brightness += reading
avg_room_brightness /= 3

#turn on led strip
for i in range(0,8):
    strip[i] = [255,255,255]
strip.write()

#MAIN LOOP
while True:
    #update light level
    ldr_readings = get_ldr_readings()
    
    #change buzzer frequency
    buzzer_left.freq(light_to_freq(ldr_readings[0]))
    buzzer_mid.freq(light_to_freq(ldr_readings[1]))
    buzzer_right.freq(light_to_freq(ldr_readings[2]))
    
    #update volume
    distance = measure_distance()
    volume = int((distance/25)*32768) #sets volume (0-32768) depending on distance. close = quiet, far = loud
    if volume>32768:
        volume = 32768
    if volume<0:
        volume = 0
    
    #play notes
    if(ldr_readings[0] < avg_room_brightness): #left buzzer
        buzzer_left.duty_u16(volume)
    else:
        buzzer_left.duty_u16(0)
    
    if(ldr_readings[1] < avg_room_brightness): #middle buzzer
        buzzer_mid.duty_u16(volume)
    else:
        buzzer_mid.duty_u16(0)
    
    if(ldr_readings[2] < avg_room_brightness): #right buzzer
        buzzer_right.duty_u16(volume)
    else:
        buzzer_right.duty_u16(0)
    
    print (f"Calibrated brightness: {avg_room_brightness}		LDR readings: {ldr_readings}")
    print (f"Measured distance: {distance}		Volume:{volume}")
    
    time.sleep(.05)
    
    
    

